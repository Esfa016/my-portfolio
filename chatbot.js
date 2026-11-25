(() => {
  // Free access key from https://web3forms.com. Messages are emailed to the address you
  // registered the key with. The key is designed to be public, so it is safe in this file.
  const WEB3FORMS_KEY = '6e51df72-a6fb-4382-9f4c-0514957a675f';
  const ENDPOINT = 'https://api.web3forms.com/submit';

  const log = document.getElementById('chat-log');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const suggestions = document.getElementById('chat-suggestions');

  const transcript = [];      // { who: 'visitor' | 'bot', text, time }
  const lead = {};            // name, email, company, message
  let flow = null;            // current step of the contact flow, or null
  let typedSinceSend = false; // visitor typed something that hasn't been sent yet
  let sentUpTo = 0;           // transcript length at the last successful send

  const INTENTS = [
    { keys: ['recruit', 'hire', 'hiring', 'contact', 'email', 'reach', 'touch', 'message', 'talk', 'interview', 'position', 'vacancy'],
      start: true },
    { keys: ['hi', 'hello', 'hey', 'salam', 'selam'],
      reply: "Hi! Ask me about Sammy's experience, stack, or availability. If you're a recruiter, tap \"I'm a recruiter\" and I'll pass your details on." },
    { keys: ['available', 'availability', 'open to', 'opportunit', 'freelance', 'remote', 'notice'],
      reply: 'Sammy is open to select opportunities, especially backend-heavy products and teams that care about building software properly. He works remotely with teams in the US, Nigeria, and Ethiopia.' },
    { keys: ['ai', 'voice', 'llm', 'livekit', 'twilio', 'agent', 'call'],
      reply: 'At SEEB AI, Sammy builds the services behind AI phone and SMS agents: inbound and outbound calling, appointment booking, warm transfer, recordings, transcripts, and the Twilio-to-LiveKit bridge the agents run on.' },
    { keys: ['experience', 'work', 'worked', 'career', 'years', 'company', 'companies', 'seeb', 'touchcore'],
      reply: 'Four-plus years in production. Currently Backend Engineer at SEEB AI (AI voice and scheduling, since Oct 2024) and Backend Developer at Touchcore Africa (since Mar 2023). Earlier: Prophecius Technologies, DAN Energy R&D, and Yasmin Jemal Construction.' },
    { keys: ['skill', 'stack', 'tech', 'node', 'nest', 'typescript', 'mongo', 'postgres', 'language', 'tools'],
      reply: 'Core stack: Node.js, NestJS, TypeScript, MongoDB, and PostgreSQL with Prisma. Also Redis/BullMQ, Docker, LiveKit, Twilio, and OAuth/webhook integrations. React and Next.js when a backend change needs a screen.' },
    { keys: ['project', 'built', 'portfolio', 'odiopay', 'marketplace', 'intraverse', 'nobi', 'mealticket'],
      reply: 'Selected work: SEEB AI (AI communication), Odiopay (buy-now-pay-later), BTM Marketplace, Nobi (business software), MealTicket (meal service), and Intraverse (travel platform microservices). The Projects section above has details.' },
    { keys: ['education', 'degree', 'study', 'university', 'school', 'hilcoe'],
      reply: 'B.Sc. in Computer Science from HiLCoE School of Computer Science and Technology, Addis Ababa.' },
    { keys: ['where', 'location', 'based', 'addis', 'ethiopia', 'timezone'],
      reply: 'Sammy is based in Addis Ababa, Ethiopia (EAT, UTC+3) and works remotely with international teams.' },
    { keys: ['thank', 'thanks', 'great', 'cool', 'awesome'],
      reply: 'Happy to help! Anything else? You can also leave a message for Sammy directly.' },
  ];

  const DEFAULT_SUGGESTIONS = ["I'm a recruiter", 'Leave a message', 'Experience', 'Tech stack', 'Availability'];

  // ---------- rendering ----------
  function append(who, text) {
    transcript.push({ who, text, time: new Date().toISOString() });
    const msg = document.createElement('div');
    msg.className = 'chat-msg ' + (who === 'visitor' ? 'user' : 'bot');
    msg.textContent = text;
    log.appendChild(msg);
    log.scrollTop = log.scrollHeight;
  }

  function botSay(text, nextSuggestions = flow ? ['Cancel'] : DEFAULT_SUGGESTIONS) {
    const typing = document.createElement('div');
    typing.className = 'chat-msg bot typing';
    typing.textContent = '…';
    log.appendChild(typing);
    log.scrollTop = log.scrollHeight;
    setSuggestions([]);
    return new Promise(resolve => setTimeout(() => {
      typing.remove();
      append('bot', text);
      setSuggestions(nextSuggestions);
      resolve();
    }, 450));
  }

  function setSuggestions(list) {
    suggestions.replaceChildren(...list.map(label => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => handle(label, false));
      return b;
    }));
  }

  // ---------- sending to Sammy ----------
  function transcriptText() {
    return transcript
      .map(m => `[${m.time.slice(11, 16)} UTC] ${m.who === 'visitor' ? 'Visitor' : 'Bot'}: ${m.text}`)
      .join('\n');
  }

  function buildPayload(subject) {
    const fd = new FormData();
    fd.append('access_key', WEB3FORMS_KEY);
    fd.append('subject', subject);
    fd.append('from_name', 'Portfolio chatbot');
    fd.append('botcheck', '');
    if (lead.name) fd.append('name', lead.name);
    if (lead.email) fd.append('email', lead.email); // becomes the reply-to address
    if (lead.company) fd.append('company', lead.company);
    if (lead.message) fd.append('message', lead.message);
    fd.append('page', location.href);
    fd.append('conversation', transcriptText());
    return fd;
  }

  async function sendLead() {
    if (!WEB3FORMS_KEY) {
      console.warn('chatbot.js: set WEB3FORMS_KEY to receive messages.');
      return false;
    }
    const who = lead.company ? `${lead.name} (${lead.company})` : lead.name;
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: buildPayload(`Portfolio: new message from ${who}`),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      sentUpTo = transcript.length;
      typedSinceSend = false;
      return true;
    } catch (err) {
      console.error('chatbot.js: send failed', err);
      return false;
    }
  }

  // When the visitor leaves, send any conversation they typed that hasn't been sent yet.
  function flushOnLeave() {
    if (!WEB3FORMS_KEY || !typedSinceSend || transcript.length <= sentUpTo) return;
    const subject = lead.email
      ? `Portfolio: follow-up conversation from ${lead.name}`
      : 'Portfolio: anonymous chat conversation';
    if (navigator.sendBeacon(ENDPOINT, buildPayload(subject))) {
      sentUpTo = transcript.length;
      typedSinceSend = false;
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushOnLeave();
  });
  window.addEventListener('pagehide', flushOnLeave);

  // ---------- contact flow ----------
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  async function startFlow(kind) {
    lead.kind = kind;
    flow = 'name';
    await botSay(kind === 'recruiter'
      ? "Great, I'll pass your details straight to Sammy. What's your name?"
      : "Sure, I'll make sure Sammy gets it. What's your name?");
  }

  async function continueFlow(text) {
    if (/^(cancel|stop|nevermind|never mind)$/i.test(text)) {
      flow = null;
      return botSay('No problem. Ask me anything else.');
    }
    if (flow === 'name') {
      lead.name = text.slice(0, 80);
      flow = 'email';
      return botSay(`Thanks, ${lead.name.split(' ')[0]}. What email should Sammy reply to?`);
    }
    if (flow === 'email') {
      if (!EMAIL_RE.test(text)) return botSay("That doesn't look like an email address. Could you check it?");
      lead.email = text;
      flow = 'company';
      return botSay(lead.kind === 'recruiter'
        ? 'Which company or client are you hiring for?'
        : 'Company or project, if any?', ['Skip', 'Cancel']);
    }
    if (flow === 'company') {
      if (!/^skip$/i.test(text)) lead.company = text.slice(0, 120);
      flow = 'message';
      return botSay(lead.kind === 'recruiter'
        ? 'Briefly, what role is it and what would you like to discuss?'
        : 'What would you like to tell or ask Sammy?');
    }
    if (flow === 'message') {
      lead.message = text;
      flow = null;
      setSuggestions([]);
      const ok = await sendLead();
      return botSay(ok
        ? `Sent! Sammy will get back to you at ${lead.email}. Anything else you'd like to know in the meantime?`
        : "Sorry, I couldn't send that right now. Please try again in a moment.",
        ok ? ['Experience', 'Tech stack', 'Availability'] : ['Leave a message']);
    }
  }

  // ---------- question answering ----------
  function match(question) {
    const q = question.toLowerCase();
    const words = q.split(/[^a-z0-9&]+/).filter(Boolean);
    let best = null, bestScore = 0;
    for (const intent of INTENTS) {
      const score = intent.keys.reduce((n, k) =>
        n + (k.length <= 3 ? words.includes(k) : q.includes(k)), 0);
      if (score > bestScore) { best = intent; bestScore = score; }
    }
    return best;
  }

  async function handle(raw, typed = true) {
    const text = raw.trim().slice(0, 500);
    if (!text) return;
    append('visitor', text);
    if (typed) typedSinceSend = true;

    if (flow) return continueFlow(text);
    if (text === "I'm a recruiter") return startFlow('recruiter');
    if (text === 'Leave a message') return startFlow('message');

    const intent = match(text);
    if (intent?.start) return startFlow(/recruit|hir|interview|position|vacancy/i.test(text) ? 'recruiter' : 'message');
    if (intent) return botSay(intent.reply);
    return botSay(
      "Good question. I don't have the answer, but Sammy will see this conversation. Leave your email if you'd like a reply.",
      ['Leave a message', "I'm a recruiter"]
    );
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const value = input.value;
    input.value = '';
    handle(value, true);
  });

  append('bot', "Hi, I'm Sammy's portfolio assistant. Ask me about his work, or leave a message and he'll get back to you.");
  setSuggestions(DEFAULT_SUGGESTIONS);
})();
