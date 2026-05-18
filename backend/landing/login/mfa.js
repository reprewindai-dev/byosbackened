/**
 * Veklom MFA UI Integration
 * Handles the multi-factor authentication prompt and verification.
 * Wires into VK.finishGithubMfa in auth.js.
 */
(function() {
    'use strict';

    function renderMFAUI(challengeToken) {
        const root = document.getElementById('root');
        if (!root) return;

        root.innerHTML = `
            <div class="min-h-screen flex items-center justify-center bg-ink p-4">
                <div class="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-8 shadow-2xl">
                    <div class="text-center mb-8">
                        <h2 class="text-2xl font-bold text-white mb-2">Two-Factor Authentication</h2>
                        <p class="text-zinc-400 text-sm">Enter the code from your authenticator app to continue.</p>
                    </div>
                    
                    <form id="mfa-form" class="space-y-6">
                        <div class="space-y-2">
                            <label class="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Authentication Code</label>
                            <input 
                                type="text" 
                                id="mfa-code" 
                                placeholder="000000" 
                                class="w-full bg-black border border-zinc-800 rounded-lg p-3 text-center text-2xl font-mono tracking-widest text-white focus:outline-none focus:border-orange-500 transition-colors"
                                maxlength="6"
                                required
                                autofocus
                            />
                        </div>

                        <div id="mfa-error" class="hidden bg-red-900/20 border border-red-900 text-red-400 text-xs p-3 rounded-lg text-center"></div>

                        <button 
                            type="submit" 
                            class="w-full bg-gradient-to-r from-orange-600 to-orange-500 text-white font-bold py-3 rounded-lg shadow-lg hover:from-orange-500 hover:to-orange-400 transform active:scale-[0.98] transition-all"
                        >
                            Verify Identity
                        </button>
                    </form>

                    <div class="mt-8 text-center">
                        <button onclick="location.href='/login/'" class="text-zinc-500 text-sm hover:text-white transition-colors">
                            &larr; Back to login
                        </button>
                    </div>
                </div>
            </div>
        `;

        const form = document.getElementById('mfa-form');
        const codeInput = document.getElementById('mfa-code');
        const errorDiv = document.getElementById('mfa-error');

        form.onsubmit = async (e) => {
            e.preventDefault();
            const code = codeInput.value.trim();
            if (code.length !== 6) return;

            errorDiv.classList.add('hidden');
            
            try {
                const response = await window.VK.finishGithubMfa({
                    challenge_token: challengeToken,
                    mfa_code: code
                });
                
                // On success, redirect to workspace root
                window.location.href = '/login/#/';
            } catch (err) {
                errorDiv.textContent = err.message || 'Verification failed. Please try again.';
                errorDiv.classList.remove('hidden');
            }
        };
    }

    // Check for MFA requirement on load
    window.addEventListener('load', () => {
        const urlParams = new URLSearchParams(window.location.search);
        const challengeToken = urlParams.get('challenge');
        
        if (challengeToken) {
            renderMFAUI(challengeToken);
        }
    });
})();
