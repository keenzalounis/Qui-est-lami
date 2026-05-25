let myPseudo = "";
let myAnecdoteSubmitted = false;
let myVoteSubmittedFor = "";

/**
 * Transmits the data to the server via a POST request, in order for it to performe an action.
 * 
 * @param {string} action The action wanted to be performed. 
 * @param {Object} extraData data.
 * 
 * @returns {void} This function triggers an asynchronous update of the UI via the updateUI callback once the server responds.
 */
function performAction(action, extraData = {}) {
    myPseudo = $('#pseudo').val() || myPseudo;
    
    if (!myPseudo && action !== 'reset') { 
        alert("Veuillez entrer un pseudo."); 
        return; 
    }
    
    const data = { action: action, pseudo: myPseudo, password: $('#password').val(), ...extraData };

    $.post('server.php', data, updateUI, 'json'); // Sending the data to the server
}


/**
 * Validates and sends the anecdote entered by the user while updating the interface.
 * 
 * @returns {void}
 */
function submitAnecdote() {
    const text = $('#anecdote').val();
    
    if (text.length < 3) 
        return;
    
    myAnecdoteSubmitted = true;
    
    $('#btn-submit-anecdote').hide();
    $('#anecdote').prop('disabled', true); // To avoid double submissions
    $('#writing-status').text('En attente des autres joueurs...');

    performAction('submit_anecdote', { anecdote: text });
}


/**
 * Records the user's vote for the currently displayed anecdote and updates the UI state.
 * 
 * @param {string|number} voteChoice The value representing the user's selection.
 * 
 * @retun {void}
 */
function submitVote(voteChoice) {
    myVoteSubmittedFor = $('#current-anecdote-text').text();
    
    $('#vote-container').addClass('hidden');
    $('#vote-status').removeClass('hidden');
    performAction('vote', { vote: voteChoice });
}

/**
 * Updates the entire game interface based on the current game state received from the server.
 * 
 * @param {Object} state The global state object containing phase, players, anecdotes, votes, and scores.
 * 
 * @returns {void} Does DOM manipulations and does not return a value.
 */
function updateUI(state) {
    if (!state) return;

    // Hadding all the phases
    $('#phase-login, #phase-waiting, #phase-writing, #phase-voting, #phase-reveal, #phase-results').addClass('hidden');
    $('#phase-' + state.phase).removeClass('hidden');

    // LOBBY
    if (state.phase === 'waiting') {
        $('#player-list').html(state.players.map(p => `<li>${p} ${p === myPseudo ? '(Vous)' : ''}</li>`).join(''));
        $('#player-count').text(state.players.length);
        if (state.players.length >= 2) {
            $('#btn-start').removeClass('hidden');
            $('#waiting-msg').addClass('hidden');
        }
    }

    // VOTING
    if (state.phase === 'voting') {
        const author = state.current_author;
        const currentAnecdoteText = state.anecdotes[author];
        $('#current-anecdote-text').text(currentAnecdoteText);
        // Reset the voting form if we move on to a new anecdote
        if (myVoteSubmittedFor !== currentAnecdoteText) {
            $('#vote-container').removeClass('hidden');
            $('#vote-status').addClass('hidden');
        }
        // If this is MY anecdote, I cannot vote
        if (author === myPseudo) {
            $('#vote-container').addClass('hidden');
            $('#vote-status').removeClass('hidden').text("C'est votre anecdote ! Observez les autres voter...");
        } else {
            // Generate the voting buttons
            let buttonsHtml = '';
            state.players.forEach(p => {
                if (p !== myPseudo) {
                    buttonsHtml += `<button class="vote-btn" onclick="submitVote('${p}')">${p}</button>`;
                }
            });
            buttonsHtml += `<button class="btn-secondary" onclick="submitVote('?')">Je ne sais pas</button>`;
            $('#vote-buttons').html(buttonsHtml);
        }
    }

    // REVEAL
    if (state.phase === 'reveal') {
        const author = state.current_author;
        $('#reveal-anecdote-text').text(state.anecdotes[author]);
        $('#reveal-author').text(author);
        
        let votesHtml = '';
        for (const [voter, guess] of Object.entries(state.votes[author] || {})) {
            const icon = (guess === author) ? 'Bravo! Goodguess.' : 'Too bad, not quit.';
            votesHtml += `<li>${voter} a voté : <b>${guess}</b> ${icon}</li>`;
        }
        $('#reveal-votes-list').html(votesHtml);
    }

    // RESULTS
    if (state.phase === 'results') {
        let rankHtml = '';
        for (const [player, score] of Object.entries(state.scores)) {
            rankHtml += `<li>${player} : ${score} point(s)</li>`;
        }
        $('#results-list').html(rankHtml);
        
        // Reset local variables for next game
        myAnecdoteSubmitted = false;
        myVoteSubmittedFor = "";
        $('#anecdote').val('').prop('disabled', false);
        $('#btn-submit-anecdote').show();
        $('#writing-status').text('');
    }
}

// Polling
setInterval(() => {
    if (myPseudo !== "") {
        $.get('server.php', { action: 'get_state', pseudo: myPseudo }, updateUI, 'json');
    }
}, 1500);