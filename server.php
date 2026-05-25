<?php
// server.php

/**
 * Inform the client that the output is a JSON-encoded string.
 */
header('Content-Type: application/json');

$dataFile = 'game_data.json';
$lockFile = 'game_data.lock'; // used for file locking

/**
 * Initializes the game.
 * 
 * @return Assocoative_array Returns an asso array of this fomat: array{phase: string, passwoed: string, players: array, anecdotes: array, votes: array, current_author: string, scores: array}.
 */
function initGame() {
    return [
        'phase' => 'login', // Phases: login, waiting, writing, voting, reveal, results
        'password' => '',
        'players' => [],
        'anecdotes' => [], // Format: [pseudo => anecdote]
        'votes' => [],     // Format: [auteur_anecdote => [votant => choix]]
        'current_author' => '', 
        'scores' => []     // Format: [pseudo => score]
    ];
}

/**
 * Updates the state of the game.
 * 
 * @param callable $callback A function that accepts the current state array and returns the updated state array.
 * 
 * @return associative_array The updated state array.
 */
function updateGameState($callback) {
    global $dataFile, $lockFile; // Bridging the gap to the global scope
    
    $fp = fopen($lockFile, 'w+');
    
    if (flock($fp, LOCK_EX)) { // Exlusive lock
        $data = file_exists($dataFile) ? 
                json_decode(file_get_contents($dataFile), true) : 
                initGame();
        
        $newData = $callback($data); // Updating the data

        if ($newData !== null) {
            file_put_contents($dataFile, json_encode($newData));
            $data = $newData;
        }
        flock($fp, LOCK_UN); // Releasing the lock
    }

    fclose($fp);
    
    return $data;
}

$action = $_POST['action'] ?? $_GET['action'] ?? '';
$pseudo = $_POST['pseudo'] ?? '';

$state = updateGameState(function($data) use ($action, $pseudo) {
    if ($action === 'create') {
        $data = initGame();
        $data['phase'] = 'waiting';
        $data['password'] = $_POST['password'];
        $data['players'][] = $pseudo;
        $data['scores'][$pseudo] = 0;
        
        return $data;
    }
    
    
    if ($action === 'join' && $data['phase'] === 'waiting') {
        if ($_POST['password'] === $data['password'] && !in_array($pseudo, $data['players'])) {
            $data['players'][] = $pseudo;
            $data['scores'][$pseudo] = 0;
        }
        
        return $data;
    }
    
    
    if ($action === 'start' && in_array($pseudo, $data['players']) && count($data['players']) >= 2) {
        $data['phase'] = 'writing';
        
        return $data;
    }
    
    
    if ($action === 'submit_anecdote' && in_array($pseudo, $data['players'])) {
        $data['anecdotes'][$pseudo] = $_POST['anecdote'];
        // If everyone played there turn, we vote
        if (count($data['anecdotes']) === count($data['players'])) {
            $data['phase'] = 'voting';
            $data['current_author'] = array_keys($data['anecdotes'])[0];
            $data['votes'][$data['current_author']] = [];
        }
        
        return $data;
    }
    
    
    if ($action === 'vote' && in_array($pseudo, $data['players'])) {
        $author = $data['current_author'];
        $data['votes'][$author][$pseudo] = $_POST['vote'];

        
        if (count($data['votes'][$author]) >= count($data['players']) - 1) {
            $data['phase'] = 'reveal';
            
            foreach ($data['votes'][$author] as $voter => $guess) {
                if ($guess === $author) {
                    $data['scores'][$voter] += 1;
                }
            }
        }
        
        return $data;
    }
    
    
    if ($action === 'next' && in_array($pseudo, $data['players'])) {
        $authors = array_keys($data['anecdotes']);
        $currentIndex = array_search($data['current_author'], $authors);
        
        if ($currentIndex !== false && isset($authors[$currentIndex + 1])) {
            $data['current_author'] = $authors[$currentIndex + 1];
            $data['votes'][$data['current_author']] = [];
            $data['phase'] = 'voting';
        } else {
            
            $data['phase'] = 'results';
            arsort($data['scores']);
        }
        
        return $data;
    }
    
    
    if ($action === 'reset') {
        
        return initGame();
    }
    
    
    return null; // Pour 'get_state', on ne modifie nada
});

echo json_encode($state);
?>