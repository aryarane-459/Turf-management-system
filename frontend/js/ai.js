/**
 * Client-side AI module.
 * Manages floating Turf AI chatbot drawer, natural language search,
 * review sentiment rendering, and admin AI analytics interactions.
 */

const TurfAI = {
  isOpen: false,

  init() {
    this.injectChatDrawer();
    this.bindSearchForm();
  },

  /** Inject floating Turf AI drawer into DOM */
  injectChatDrawer() {
    if (document.getElementById('turfAiFab')) return;

    const fab = document.createElement('button');
    fab.id = 'turfAiFab';
    fab.className = 'turf-ai-fab';
    fab.innerHTML = '✨';
    fab.title = 'Open Turf AI Assistant';
    fab.onclick = () => this.toggleDrawer();

    const drawer = document.createElement('div');
    drawer.id = 'turfAiDrawer';
    drawer.className = 'turf-ai-drawer hidden';
    drawer.innerHTML = `
      <div class="turf-ai-header">
        <div style="display:flex;align-items:center;gap:0.5rem;font-weight:700">
          <span style="font-size:1.2rem">✨</span> Turf AI Assistant
        </div>
        <button type="button" id="closeAiBtn" onclick="TurfAI.closeDrawer()" style="background:none;border:none;color:white;font-size:1.5rem;line-height:1;cursor:pointer;padding:0 4px">&times;</button>
      </div>
      <div class="turf-ai-messages" id="turfAiMessages">
        <div class="chat-msg bot">
          Hey! 👋 What kind of game or turf are you looking for today?
        </div>
      </div>
      <div class="turf-ai-input-bar">
        <input type="text" id="turfAiInput" placeholder="Ask Turf AI (e.g. Football turf for 8 people)..." onkeypress="if(event.key==='Enter') TurfAI.sendChatMessage()">
        <button class="btn btn-primary btn-sm" onclick="TurfAI.sendChatMessage()" style="border-radius:20px">Send</button>
      </div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(drawer);
  },

  toggleDrawer() {
    const drawer = document.getElementById('turfAiDrawer');
    if (!drawer) return;
    if (drawer.classList.contains('hidden')) {
      drawer.classList.remove('hidden');
      this.isOpen = true;
    } else {
      drawer.classList.add('hidden');
      this.isOpen = false;
    }
  },

  closeDrawer() {
    const drawer = document.getElementById('turfAiDrawer');
    if (!drawer) return;
    drawer.classList.add('hidden');
    this.isOpen = false;
  },

  async sendChatMessage() {
    const input = document.getElementById('turfAiInput');
    const msgContainer = document.getElementById('turfAiMessages');
    const query = input.value.trim();

    if (!query) return;

    // Append user message
    const userBubble = document.createElement('div');
    userBubble.className = 'chat-msg user';
    userBubble.textContent = query;
    msgContainer.appendChild(userBubble);
    input.value = '';
    msgContainer.scrollTop = msgContainer.scrollHeight;

    // Show bot thinking state
    const botThinking = document.createElement('div');
    botThinking.className = 'chat-msg bot';
    botThinking.innerHTML = '✨ <em>Turf AI is thinking...</em>';
    msgContainer.appendChild(botThinking);
    msgContainer.scrollTop = msgContainer.scrollHeight;

    try {
      const res = await API.post('/ai/chat', { message: query });
      const { reply, suggestedActions } = res.data;

      botThinking.innerHTML = reply;

      if (suggestedActions && suggestedActions.length > 0) {
        const actionPills = document.createElement('div');
        actionPills.style.marginTop = '0.5rem';
        actionPills.style.display = 'flex';
        actionPills.style.gap = '0.35rem';
        actionPills.style.flexWrap = 'wrap';

        suggestedActions.forEach(act => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-ghost btn-sm';
          btn.style.fontSize = '0.75rem';
          btn.style.padding = '0.2rem 0.6rem';
          btn.textContent = act;
          btn.onclick = () => {
            if (act.includes('Book') || act.includes('Turf')) {
              window.location.href = '/turfs.html';
            } else if (act.includes('My Bookings')) {
              window.location.href = '/my-bookings.html';
            }
          };
          actionPills.appendChild(btn);
        });

        botThinking.appendChild(actionPills);
      }
    } catch (err) {
      botThinking.textContent = "Sorry, I couldn't process your request right now. Please try again.";
    }

    msgContainer.scrollTop = msgContainer.scrollHeight;
  },

  bindSearchForm() {
    const aiForm = document.getElementById('aiSearchForm');
    const aiInput = document.getElementById('aiSearchInput');

    if (aiForm && aiInput) {
      aiForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const query = aiInput.value.trim();
        if (!query) return;

        API.showLoading();
        try {
          const res = await API.post('/ai/recommendations', { query });
          if (window.TurfsPage) {
            window.TurfsPage.renderTurfs(res.data.recommendations);
          }
        } catch (err) {
          Toast.show(err.message, 'error');
        } finally {
          API.hideLoading();
        }
      });
    }
  },

  async loadReviewSummary(turfId) {
    const container = document.getElementById('aiReviewSummaryContainer');
    if (!container) return;

    try {
      const res = await API.get(`/ai/review-summary?turfId=${turfId}`);
      const { summary } = res.data;

      container.innerHTML = `
        <div class="card mb-3" style="background:#F8FAFC;border:1px solid #E2E8F0;padding:1.25rem;border-radius:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem">
            <h4 style="display:flex;align-items:center;gap:0.4rem;color:var(--primary);margin:0">
              ✨ AI Review Sentiment Summary
            </h4>
            <span class="badge badge-approved" style="font-weight:700">${summary.positivePercent}% Positive</span>
          </div>
          <p style="font-size:0.9rem;color:var(--text-muted);margin-bottom:1rem">
            ${summary.aiSummaryText}
          </p>

          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(140px, 1fr));gap:0.75rem">
            ${summary.topics.map(t => `
              <div style="background:white;padding:0.6rem 0.8rem;border-radius:10px;border:1px solid #E2E8F0">
                <div style="font-size:0.75rem;color:var(--text-muted)">${t.icon} ${t.topic}</div>
                <div style="font-weight:700;color:var(--primary);font-size:0.95rem">${t.score}% match</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } catch (err) {
      console.warn('Review summary fail', err);
    }
  },
};

document.addEventListener('DOMContentLoaded', () => {
  TurfAI.init();
});
