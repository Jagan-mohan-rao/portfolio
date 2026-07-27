import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  FileUp,
  Flame,
  Image as ImageIcon,
  Lightbulb,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MapPin,
  MessageCircle,
  Music2,
  Paperclip,
  Phone,
  Plane,
  Send,
  Shield,
  TrendingUp,
  Utensils,
  Video,
  Volume2,
  X
} from "lucide-react";
import { apiClient } from "./services/api.js";

const portfolio = {
  name: "Jagan's Portfolio",
  title: "Freelance Video Editor",
  bio: "I edit short-form videos, YouTube content, cinematic event highlights, motion graphics, and graphic design assets for creators and brands.",
  location: "India",
  availability: "Available now",
  behanceUrl: "https://www.behance.net/gallery/238100589/PORTFOLIO-VIDEO-EDITOR-JAGAN-RAO",
  vimeoVideos: [
    {
      title: "Video 1",
      embed: "https://player.vimeo.com/video/1162730078?badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1&muted=1&loop=1"
    },
    {
      title: "Video 2",
      embed: "https://player.vimeo.com/video/1213203886?badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1&muted=1&loop=1"
    },
    {
      title: "Video 3",
      embed: "https://player.vimeo.com/video/1213203886?title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479"
    }
  ]
};

const PAYMENT_QR_SRC = "/portfolio/payment-qr.png";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("jp_token") || "");
  const [user, setUser] = useState(JSON.parse(localStorage.getItem("jp_user") || "null"));
  const [authOpen, setAuthOpen] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [notice, setNotice] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [paymentPage, setPaymentPage] = useState(null);
  const api = useMemo(() => apiClient(token), [token]);
  const signedIn = Boolean(token && user);

  const refresh = useCallback(async () => {
    if (!token) return;
    const [meData, messageData] = await Promise.all([api("/me"), api("/messages")]);
    setUser(meData.user);
    localStorage.setItem("jp_user", JSON.stringify(meData.user));
    setConversations(messageData.conversations);
    if (meData.user.role === "admin") {
      const analyticsData = await api("/messages/analytics/summary");
      setAnalytics(analyticsData.analytics);
    }
  }, [api, token]);

  useEffect(() => {
    refresh().catch((error) => {
      setNotice(error.message);
      if (error.message.toLowerCase().includes("session")) logout();
    });
  }, [refresh]);

  function persistSession(payload) {
    setToken(payload.token);
    setUser(payload.user);
    localStorage.setItem("jp_token", payload.token);
    localStorage.setItem("jp_user", JSON.stringify(payload.user));
    setAuthOpen(false);
  }

  function logout() {
    setToken("");
    setUser(null);
    setConversations([]);
    localStorage.removeItem("jp_token");
    localStorage.removeItem("jp_user");
  }

  async function sendClientMessage(payload) {
    if (!signedIn) {
      setAuthOpen(true);
      return;
    }
    const data = await api("/messages", { method: "POST", body: JSON.stringify(payload) });
    setConversations((current) => upsertConversation(current, data.conversation));
    setNotice("Your message was sent to Jagan.");
  }

  async function adminReply(conversationId, text) {
    const data = await api(`/messages/${conversationId}/reply`, { method: "POST", body: JSON.stringify({ text }) });
    setConversations((current) => upsertConversation(current, data.conversation));
  }

  async function createPayment(conversationId, payment) {
    const data = await api(`/messages/${conversationId}/payment-requests`, {
      method: "POST",
      body: JSON.stringify(payment)
    });
    setConversations((current) => upsertConversation(current, data.conversation));
  }

  async function uploadFile(conversationId, file, purpose = "requirement") {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("purpose", purpose);
    const response = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:4000/api"}/messages/${conversationId}/uploads`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Upload failed");
    setConversations((current) => upsertConversation(current, data.conversation));
  }

  async function uploadFinalEdit(conversationId, file) {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:4000/api"}/messages/${conversationId}/final-delivery`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Final edit upload failed");
    setConversations((current) => upsertConversation(current, data.conversation));
  }

  async function updatePayment(paymentId, status, extra = {}) {
    await api(`/messages/payment-requests/${paymentId}`, { method: "PATCH", body: JSON.stringify({ status, ...extra }) });
    await refresh();
  }

  async function completePayment(request) {
    await updatePayment(request.id, "processing");
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const transactionId = `UPI-${Date.now().toString(36).toUpperCase()}`;
    await updatePayment(request.id, "paid", { transactionId });
    setPaymentPage({ ...request, status: "paid", transactionId, paidAt: new Date().toISOString() });
    setTimeout(() => setPaymentPage(null), 2200);
  }

  return (
    <main>
      <SiteHeader
        user={user}
        signedIn={signedIn}
        onAuth={() => setAuthOpen(true)}
        onLogout={logout}
      />
      {notice && <button className="toast" type="button" onClick={() => setNotice("")}>{notice}<X size={15} /></button>}
      {paymentPage && (
        <PaymentPage
          request={paymentPage}
          onBack={() => setPaymentPage(null)}
          onComplete={completePayment}
        />
      )}
      {!paymentPage && (
      <>
      {!signedIn && (

   <PortfolioPage
      signedIn={signedIn}
      onAuth={()=>setAuthOpen(true)}
      onSend={sendClientMessage}
   />

)}



{signedIn && user.role !== "admin" && (
<>
      <ClientPortal
      user={user}
      conversations={conversations}
      onSend={sendClientMessage}
      onPaymentStatus={updatePayment}
      onUpload={uploadFile}
      onPay={(request) => setPaymentPage(request)}
   />

   <section id="videos">
      <VideoShowcase />
   </section>
</>
)}

{signedIn && user.role==="admin" && (
<>
   <AdminInbox
      conversations={conversations}
      onReply={adminReply}
      onPayment={createPayment}
      onPaymentStatus={updatePayment}
      onUpload={uploadFile}
      onFinalUpload={uploadFinalEdit}
      analytics={analytics}
   />

   <section id="earnings">
      <AdminAnalytics analytics={analytics}/>
   </section>

   <section id="videos">
      <VideoShowcase/>
   </section>
</>
)}
      </>
      )}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onSession={persistSession} />}
    </main>
  );
}

function SiteHeader({ user, signedIn, onAuth, onLogout }) {

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const isAdmin = user?.role === "admin";
  const profileInitial = (user?.name || user?.email || "U").trim().charAt(0).toUpperCase();
  const navLinks = !signedIn
    ? [
        ["Portfolio", "#portfolio"],
        ["Videos", "#videos"],
        ["Contact", "#contact"]
      ]
    : isAdmin
      ? [
          ["Chat", "#admin"],
          ["Earnings", "#earnings"],
          ["Videos", "#videos"]
        ]
      : [
          ["Chat", "#messages"],
          ["Videos", "#videos"]
        ];

  function closeMenu() {
    setMenuOpen(false);
    setProfileOpen(false);
    menuButtonRef.current?.focus();
  }

  function authFromMenu() {
    closeMenu();
    onAuth();
  }

  function logoutFromMenu() {
    closeMenu();
    onLogout();
  }

  function toggleProfile() {
    setProfileOpen((open) => !open);
  }

  return (
    <header className="site-header">
      <button
        ref={menuButtonRef}
        className="mobile-menu-button"
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(true)}
      >
        <Menu size={24} />
      </button>

      <a className="logo">
        <span>JP</span>
        <strong>Jagan's Portfolio</strong>
      </a>

      <nav className="desktop-nav">
        {navLinks.map(([label, href]) => (
          <a key={href} href={href}>{label}</a>
        ))}
      </nav>

      {signedIn ? (
        <div className="session desktop-session">
          <span>{user.name}</span>

          <button onClick={onLogout}>
            Logout
          </button>
        </div>
      ) : (
        <button className="desktop-auth" onClick={onAuth}>
          Login
        </button>
      )}

      {signedIn && (
        <div className="mobile-profile">
          <button
            className="mobile-profile-button"
            type="button"
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
            onClick={toggleProfile}
          >
            {user.picture ? <img src={user.picture} alt="" /> : profileInitial}
          </button>
          <div className={`mobile-profile-popover${profileOpen ? " is-open" : ""}`}>
            <span>{user.name}</span>
            <button type="button" onClick={logoutFromMenu}>
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </div>
      )}
      {!signedIn && (
        <button className="mobile-login-button" type="button" onClick={onAuth}>
          Login
        </button>
      )}

      <div className={`mobile-menu-layer${menuOpen ? " is-open" : ""}`}  onClick={closeMenu}>
        <button className="mobile-menu-backdrop" type="button" aria-label="Close navigation menu" onClick={closeMenu} />
        <aside className="mobile-sidebar" aria-label="Mobile navigation" onClick={(event) => event.stopPropagation()}>
          <div className="mobile-sidebar-top">
            
            <button className="mobile-close" type="button" aria-label="Close navigation menu" onClick={closeMenu}>
              <X size={22} />
            </button>
          </div>

          <div className="mobile-sidebar-menu" role="navigation" aria-label="Mobile menu">
            {navLinks.map(([label, href]) => (
              <a className="mobile-sidebar-link" key={href} href={href} onClick={closeMenu}>{label}</a>
            ))}
            {!signedIn && (
              <button className="mobile-sidebar-link mobile-sidebar-login-link" type="button" onClick={authFromMenu}>
                Login
              </button>
            )}
          </div>

          {signedIn ? (
            <div className="mobile-sidebar-session">
              <span>{user.name}</span>
              <button onClick={logoutFromMenu}>Logout</button>
            </div>
          ) : null}
        </aside>
      </div>

    </header>
  );
}

function PortfolioPage({ signedIn, onAuth, onSend }) {
  const stackRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const DESIGN_WIDTH = 1440;

    function applyScale() {
      const stack = stackRef.current;
      const wrapper = wrapperRef.current;
      if (!stack || !wrapper) return;
      const vw = wrapper.clientWidth;
      const scale = Math.min(1, vw / DESIGN_WIDTH);
      stack.style.setProperty("--slide-scale", scale);
      stack.style.transform = `scale(${scale})`;
      // collapse the whitespace left by scale-down
      const naturalH = stack.scrollHeight;
      wrapper.style.height = `${naturalH * scale}px`;
    }

    applyScale();
    const ro = new ResizeObserver(applyScale);
    if (wrapperRef.current) ro.observe(wrapperRef.current);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <div ref={wrapperRef} className="portfolio-stack-wrapper">
        <section ref={stackRef} className="portfolio-stack" id="portfolio">
          <CoverSlide />
          <AboutSlide />
          <SkillsSlide />
        </section>
      </div>

     

      <WhatsAppFloat />

      <VideoShowcase />

      <section className="portfolio-cta">
        <a className="ghost-link" href={portfolio.behanceUrl} target="_blank" rel="noreferrer">
          Open Behance portfolio <ArrowUpRight size={17} />
        </a>
        <button className="accent" type="button" onClick={signedIn ? undefined : onAuth}>
          {signedIn ? <MessageCircle size={18} /> : <LogIn size={18} />}
          {signedIn ? "Send your message below" : "Login to talk prices"}
        </button>
      </section>

      <ContactPanel signedIn={signedIn} onAuth={onAuth} onSend={onSend} />
    </>
  );
}

function VideoShowcase() {
  useEffect(() => {
    if (document.getElementById("vimeo-player-api")) return;
    const script = document.createElement("script");
    script.id = "vimeo-player-api";
    script.src = "https://player.vimeo.com/api/player.js";
    script.async = true;
    document.body.appendChild(script);
  }, []);

  return (
    <section className="video-showcase" id="videos">

      <div>
        <p className="eyebrow">
          Vimeo showcase
        </p>

        <h2 className="video-showcase-title">
          <span className="video-title-desktop">My video editing works</span>
          <span className="video-title-mobile">My works</span>
        </h2>
      </div>

      <div className="vimeo-grid">

        {portfolio.vimeoVideos.map((video) => (

          <article
            className="vimeo-card"
            key={video.title}
          >
            <iframe
              src={video.embed}
              title={video.title}
              loading="lazy"
              frameBorder="0"
              allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />

            <h3>{video.title}</h3>

          </article>

        ))}

      </div>

    </section>
  )
}

function WhatsAppFloat() {
  return (
    <a className="whatsapp-float" href="https://wa.me/918500928401" target="_blank" rel="noreferrer" aria-label="Chat with Jagan Rao on WhatsApp">
      <MessageCircle size={24} />
    </a>
  );
}

function CoverSlide() {
  return (
    <article className="portfolio-slide cover-slide" id="top" aria-label="Jagan Rao portfolio cover">
      <div className="doodle paper-plane"><Plane size={88} strokeWidth={1.3} /></div>
      <div className="doodle book"><BookOpen size={140} strokeWidth={1.2} /></div>
      <div className="doodle notebook"></div>
      <div className="doodle pencil"></div>
      <div className="doodle wallet"></div>
      <div className="doodle flight-path"></div>
      <div className="cover-title">
        <p>JAGAN RAO'S</p>
        <h1>Port<span>folio</span>.</h1>
        <h2>VIDEO EDITOR <i></i> FREELANCER <i></i> CONTENT CREATOR</h2>
      </div>
    </article>
  );
}

function AboutSlide() {
  return (
    <article className="portfolio-slide about-slide" aria-label="About Jagan Rao">
      <div className="about-left">
        <h2>About Me</h2>
        <img className="profile-photo" src="/portfolio/jagan-profile.png" alt="Jagan Rao profile" />
        <span className="blue-pill">
          <span>Video Editor</span>
          <span>Freelancer</span>
          <span>Content Creator</span>
        </span>
        <h1>Hello, i'm<br />Jagan<br />rao</h1>
      </div>
      <div className="portfolio-link">
        <h2>Portfolio</h2>
        <h3>Benhance.com</h3>
        <p>jaganrao2</p>
        <a href="https://www.behance.net/jaganrao2" target="_blank" rel="noreferrer">www.behance.net/jaganrao2</a>
        <img className="qr-icon" src="/portfolio/behance-qr.png" alt="Behance QR code" />
      </div>
      <div className="contact-block">
        <h2>Contact</h2>
        <ContactLine icon={<Phone />} text="+91 8500928401" />
        <ContactLine icon={<Mail />} text="jaganrao.1008@gmail.com" />
        <ContactLine icon={<MapPin />} text="HYDERABAD" />
      </div>
      <div className="profile-block">
        <h2>Profile</h2>
        <div className="profile-card">
          <p>
            I'm a passionate video editor, freelancer, and content creator who loves turning raw footage into visually captivating stories. Over the years, I've worked on a variety of projects - from cinematic edits and short films to social media reels, promotional videos, and event highlights.
          </p>
          <p>
            Skilled in DaVinci Resolve, After Effects, Premiere Pro, Photoshop, and CapCut. Driven by curiosity and a love for visual storytelling, I'm always exploring new techniques to bring ideas to life with energy and style.
          </p>
          <strong>Let's collaborate and create something unforgettable.</strong>
        </div>
      </div>
    </article>
  );
}

function ContactLine({ icon, text }) {
  return (
    <div className="contact-line">
      <span>{icon}</span>
      <strong>{text}</strong>
    </div>
  );
}

function SkillsSlide() {
  const skills = [
    ["Davinci Resolve", "DR", 74],
    ["Capcut", "CC", 86],
    ["After Effects", "Ae", 64],
    ["Premier Pro", "Pr", 53],
    ["PhotoShop", "Ps", 28],
    ["Canva", "Cv", 84]
  ];
  const languages = [
    ["English", 74],
    ["Telugu", 90],
    ["Hindi", 56]
  ];

  return (
    <article className="portfolio-slide skills-slide" aria-label="Education skills and interests">
      <div className="education-block">
        <h2>Education</h2>
        <div className="education-card">
          <EducationItem year="2023-2027" school="VNR VJIET" text="Studying B.Tech in CSE-IOT" />
          <EducationItem year="2020-2022" school="NARAYANA JUNIOR COLLEGE" text="Completed intermediate in MPC" />
        </div>
        <h3>Languages known</h3>
        <div className="language-card">
          {languages.map(([name, value]) => (
            <div className="language-row" key={name}>
              <span>{name}</span>
              <Progress value={value} />
            </div>
          ))}
        </div>
      </div>
      <div className="skills-block">
        <h2>Skills</h2>
        <div className="skill-card">
          {skills.map(([name, icon, value]) => (
            <div className="skill-row" key={name}>
              <span className={`app-icon app-${icon.toLowerCase()}`}>{icon}</span>
              <strong>{name}</strong>
              <Progress value={value} />
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

function EducationItem({ year, school, text }) {
  return (
    <div className="education-item">
      <span>{year}</span>
      <div>
        <strong>{school}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}

function Progress({ value }) {
  return (
    <div className="progress-bar">
      <i style={{ width: `${value}%` }}></i>
    </div>
  );
}

function Hobby({ icon, helper, label }) {
  return (
    <div className="hobby">
      <span>
        {helper}
        {icon}
      </span>
      <strong>{label}</strong>
    </div>
  );
}

function ContactPanel({ signedIn, onAuth, onSend }) {
  const [form, setForm] = useState({ topic: "Price enquiry", text: "" });
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!signedIn) {
      onAuth();
      return;
    }
    setBusy(true);
    try {
      await onSend(form);
      setForm({ ...form, text: "" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="contact" id="contact">
      <div>
        <p className="eyebrow"><MessageCircle size={16} /> Private enquiries</p>
        <h2>Ask for pricing, delivery time, revisions, or payment details.</h2>
        <p>Visitors can view the portfolio freely. To send a message, they create an account so your admin inbox captures their name, email, and full chat history.</p>
      </div>
      <form onSubmit={submit}>
        <label>Topic
          <select value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })}>
            <option>Price enquiry</option>
            <option>Payment question</option>
            <option>Project booking</option>
            <option>General question</option>
          </select>
        </label>
        <label>Message
          <textarea
            required
            value={form.text}
            placeholder="Tell me what you need edited, deadline, duration, and style..."
            onChange={(event) => setForm({ ...form, text: event.target.value })}
          />
        </label>
        <button className="accent" type="submit" disabled={busy}>
          <Send size={18} /> {signedIn ? "Send message" : "Login with Google to message"}
        </button>
      </form>
    </section>
  );
}

function AuthModal({ onClose, onSession }) {
  const [error, setError] = useState("");
  const api = useMemo(() => apiClient(""), []);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!googleClientId) return;
    let cancelled = false;
    const button = document.getElementById("googleSignIn");

    function initGoogle() {
      if (cancelled || !window.google?.accounts?.id || !button) return;
      button.innerHTML = "";
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setError("");
          try {
            const payload = await api("/auth/google", {
              method: "POST",
              body: JSON.stringify({ credential: response.credential })
            });
            onSession(payload);
          } catch (err) {
            setError(err.message);
          }
        }
      });
      window.google.accounts.id.renderButton(button, {
        theme: "outline",
        size: "large",
        width: 320,
        text: "continue_with"
      });
    }

    if (window.google?.accounts?.id) {
      initGoogle();
      return () => { cancelled = true; };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.body.appendChild(script);
    return () => {
      cancelled = true;
      script.remove();
    };
  }, [api, googleClientId, onSession]);

  return (
    <div className="modal-backdrop">
      <section className="auth-modal">
        <button className="icon" type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <Shield size={30} />
        <h2>Login with Google</h2>
        <p className="auth-copy">Use your Google account to message Jagan, upload project files, view payment requests, and access your final edits.</p>
        {error && <p className="error">{error}</p>}
        <div id="googleSignIn" className="google-signin"></div>
        {!googleClientId && <p className="error">Google OAuth is not configured. Add VITE_GOOGLE_CLIENT_ID to .env.</p>}
      </section>
    </div>
  );
}

function ClientPortal({ user, conversations, onSend, onPaymentStatus, onUpload, onPay }) {
  const conversation = conversations[0] || null;

  return (
    <section className="portal chat-section" id="messages">
      <div className="section-title">
        <p className="eyebrow"><MessageCircle size={16} /> Messages</p>
        <h2>Chat with Jagan Rao</h2>
      </div>
      <div className="chat-shell client-shell">
        <aside className="chat-list">
          <div className="chat-list-title">Chats</div>
          <button className="chat-contact active" type="button">
            <span>JR</span>
            <div>
              <strong>Jagan Rao</strong>
              <small>Google ID: {user.email}</small>
            </div>
          </button>
        </aside>
        <ChatWindow
          title="Jagan Rao"
          subtitle={`Signed in as ${user.email}`}
          conversation={conversation}
          viewer="client"
          emptyText="Send your first message from the box below."
          onPaymentStatus={onPaymentStatus}
          onPay={onPay}
          footer={<QuickReply onSend={onSend} conversation={conversation} onUpload={onUpload} />}
        />
      </div>
    </section>
  );
}

function AdminInbox({ conversations, onReply, onPayment, onPaymentStatus, onUpload, onFinalUpload, analytics }) {
  const [selectedId, setSelectedId] = useState(conversations[0]?.id || "");
  const selectedConversation = conversations.find((conversation) => conversation.id === selectedId) || conversations[0] || null;

  return (
    <section className="admin chat-section" id="admin">
      <div className="section-title">
        <p className="eyebrow"><Shield size={16} /> Admin access</p>
        <h2>Client chat panel</h2>
      </div>
      <AdminAnalytics analytics={analytics} />
      <div className="chat-shell admin-shell">
        <aside className="chat-list">
          <div className="chat-list-title">Client chats</div>
          {conversations.map((conversation) => (
            <button
              className={`chat-contact ${selectedConversation?.id === conversation.id ? "active" : ""}`}
              type="button"
              key={conversation.id}
              onClick={() => setSelectedId(conversation.id)}
            >
              <span>{initials(conversation.client?.name || "Client")}</span>
              <div>
                <strong>{conversation.client?.name || "Client"}</strong>
                <small>Google ID: {conversation.client?.googleId || conversation.client?.email}</small>
              </div>
            </button>
          ))}
          {!conversations.length && <p className="empty">No client messages yet.</p>}
        </aside>
        <AdminChatWindow
          conversation={selectedConversation}
          onReply={onReply}
          onPayment={onPayment}
          onPaymentStatus={onPaymentStatus}
          onUpload={onUpload}
          onFinalUpload={onFinalUpload}
        />
      </div>
    </section>
  );
}

function AdminAnalytics({ analytics }) {
  if (!analytics) return null;
  return (
    <section className="admin-analytics">
      <StatBox label="Earnings" value={`Rs ${analytics.earnings}`} />
      <StatBox label="Clients" value={analytics.clients} />
      <StatBox label="Edits" value={analytics.edits} />
      <StatBox label="Avg monthly" value={`Rs ${analytics.avgMonthlyIncome}`} />
      <article className="ai-suggestion">
        <strong><TrendingUp size={18} /> AI suggestions</strong>
        {analytics.suggestions.map((item) => <p key={item}>{item}</p>)}
        <em>{analytics.quote}</em>
      </article>
    </section>
  );
}

function StatBox({ label, value }) {
  return (
    <article className="stat-box">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function AdminChatWindow({ conversation, onReply, onPayment, onPaymentStatus, onUpload, onFinalUpload }) {
  const [reply, setReply] = useState("");
  const [payment, setPayment] = useState({ amount: "", description: "", milestone: "advance", dueDate: "" });
  const [activeTab, setActiveTab] = useState("messages");
  const [adminFile, setAdminFile] = useState(null);

  if (!conversation) {
    return (
      <div className="chat-window-panel">
        <div className="chat-topbar">
          <span>JR</span>
          <div>
            <strong>Admin chat</strong>
            <small>No conversation selected</small>
          </div>
        </div>
        <p className="empty">Client messages will appear here after login and enquiry.</p>
      </div>
    );
  }

  async function submitReply(event) {
    event.preventDefault();
    if (reply.trim()) await onReply(conversation.id, reply);
    if (adminFile) await onUpload(conversation.id, adminFile, "admin-reference");
    setReply("");
    setAdminFile(null);
  }

  async function submitPayment(event) {
    event.preventDefault();
    await onPayment(conversation.id, payment);
    setPayment({ amount: "", description: "", milestone: "advance", dueDate: "" });
  }

  async function uploadFinal(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    await onFinalUpload(conversation.id, file);
    event.target.value = "";
  }

  return (
    <div className="chat-window-panel">
      <ChatHeader
        title={conversation.client?.name || "Client"}
        subtitle={`Google ID: ${conversation.client?.googleId || conversation.client?.email}`}
      />
      <ChatTabs active={activeTab} onChange={setActiveTab} />
      {activeTab === "messages" && <Messages conversation={conversation} viewer="admin" emptyText="No messages yet." />}
      {activeTab === "payments" && (
        <>
          <PaymentRequests
            requests={conversation.paymentRequests}
            viewer="admin"
            onPaymentStatus={onPaymentStatus}
            onResend={(request) => onPayment(conversation.id, {
              amount: request.amount,
              description: request.description,
              milestone: request.milestone,
              dueDate: request.dueDate
            })}
          />
          <form className="payment-row" onSubmit={submitPayment}>
            <input required type="number" min="1" value={payment.amount} placeholder="Amount Rs" onChange={(event) => setPayment({ ...payment, amount: event.target.value })} />
            <input value={payment.description} placeholder="Project / service details" onChange={(event) => setPayment({ ...payment, description: event.target.value })} />
            <input type="date" value={payment.dueDate} onChange={(event) => setPayment({ ...payment, dueDate: event.target.value })} />
            <select value={payment.milestone || "advance"} onChange={(event) => setPayment({ ...payment, milestone: event.target.value })}>
              <option value="advance">Advance 50%</option>
              <option value="remaining">Remaining 50%</option>
            </select>
            <button type="submit"><CreditCard size={18} /> Request</button>
          </form>
        </>
      )}
      {activeTab === "files" && <SharedFiles conversation={conversation} />}
      <form className="reply-row" onSubmit={submitReply}>
        <label className="upload-chip" title="Attach file">
          <Paperclip size={18} />
          <input type="file" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip" onChange={(event) => setAdminFile(event.target.files?.[0] || null)} />
        </label>
        <input required value={reply} placeholder="Reply to client..." onChange={(event) => setReply(event.target.value)} />
        <button type="submit" aria-label="Send reply"><Send size={18} /></button>
      </form>
      {adminFile && <FilePreview file={adminFile} onClear={() => setAdminFile(null)} />}
      <label className="file-action"><FileUp size={18} /> Upload final edit after payment<input type="file" onChange={uploadFinal} /></label>
    </div>
  );
}

function ChatWindow({ title, subtitle, conversation, viewer, emptyText, onPaymentStatus, onPay, footer }) {
  const [activeTab, setActiveTab] = useState("messages");
  return (
    <div className="chat-window-panel">
      <ChatHeader title={title} subtitle={subtitle} />
      <ChatTabs active={activeTab} onChange={setActiveTab} />
      {conversation ? (
        <>
          {activeTab === "messages" && <Messages conversation={conversation} viewer={viewer} emptyText={emptyText} />}
          {activeTab === "payments" && <PaymentRequests requests={conversation.paymentRequests} viewer={viewer} onPaymentStatus={onPaymentStatus} onPay={onPay} />}
          {activeTab === "files" && <SharedFiles conversation={conversation} />}
        </>
      ) : (
        <p className="empty">{emptyText}</p>
      )}
      {footer}
    </div>
  );
}

function ChatHeader({ title, subtitle }) {
  return (
    <div className="chat-topbar">
      <span>{initials(title)}</span>
      <div>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </div>
    </div>
  );
}

function ChatTabs({ active, onChange }) {
  const tabs = [
    ["messages", "Messages"],
    ["payments", "Payments"],
    ["files", "Shared Files"]
  ];
  return (
    <div className="chat-tabs">
      {tabs.map(([id, label]) => (
        <button className={active === id ? "active" : ""} type="button" key={id} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Messages({ conversation, viewer = "client", emptyText }) {
  const items = conversation?.messages || [];
  const files = [...(conversation?.uploads || []), ...(conversation?.finalDeliveries || [])];
  if (!items.length) return <p className="empty">{emptyText}</p>;

  return (
    <div className="messages">
      {items.map((message) => {
        const isMine = viewer === "admin"
          ? message.senderRole === "admin"
          : message.senderRole !== "admin";

        return (
          <article className={isMine ? "message-bubble from-me" : "message-bubble from-them"} key={message.id}>
            <span>{message.text}</span>
            {message.uploadId && <FileBubble file={files.find((file) => file.id === message.uploadId)} />}
            <small>{formatDateTime(message.createdAt)}</small>
          </article>
        );
      })}
    </div>
  );
}

function PaymentRequests({ requests = [], viewer = "client", onPaymentStatus, onPay, onResend }) {
  if (!requests.length) return <p className="empty">No payment requests yet.</p>;

  return (
    <div className="payments">
      {requests.map((request) => (
        <article className="payment-card" key={request.id}>
          <div className="payment-card-head">
            <span><CreditCard size={16} /> Rs {request.amount}</span>
            <PaymentStatus status={request.status} />
          </div>
          <p>{request.milestone === "remaining" ? "Remaining 50%" : "Advance 50%"} {request.description ? `- ${request.description}` : ""}</p>
          <dl>
            <div><dt>Due date</dt><dd>{request.dueDate || "Discussed in chat"}</dd></div>
            <div><dt>Payment method</dt><dd>Scan QR code</dd></div>
          </dl>
          {request.status === "paid" && (
            <div className="payment-success-note">
              <BadgeCheck size={17} /> Payment Successful - Rs {request.amount}
              {request.transactionId && <small>Transaction ID: {request.transactionId}</small>}
              {request.paidAt && <small>{formatDateTime(request.paidAt)}</small>}
            </div>
          )}
          <div className="payment-actions">
            {viewer !== "admin" && request.status !== "paid" && (
              <button type="button" onClick={() => onPay?.(request)}>Pay</button>
            )}
            {viewer === "admin" && (
              <>
                <button type="button" onClick={() => onPaymentStatus(request.id, request.status === "paid" ? "requested" : "paid")}>
                  {request.status === "paid" ? "Mark pending" : "Mark paid"}
                </button>
                <button type="button" onClick={() => onResend?.(request)}>Resend</button>
              </>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function SharedFiles({ conversation }) {
  const files = [...(conversation?.uploads || []), ...(conversation?.finalDeliveries || [])];
  if (!files.length) return null;

  return (
    <div className="shared-files">
      {files.map((file) => (
        <a className="shared-file-card" href={fileHref(file)} key={file.id} target="_blank" rel="noreferrer">
          {fileIcon(file)}
          <span>{file.originalName}</span>
          <small>{formatFileSize(file.size)} - {formatDateTime(file.createdAt)}</small>
        </a>
      ))}
    </div>
  );
}

function QuickReply({ onSend, conversation, onUpload }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (file && conversation) await onUpload(conversation.id, file);
    if (text.trim()) await onSend({ topic: "Follow-up message", text });
    setText("");
    setFile(null);
  }
  return (
    <div className="chat-footer">
      {conversation && (
        <label className="upload-chip"><Paperclip size={18} /><input type="file" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
      )}
      <form className="quick-reply" onSubmit={submit}>
        <input required={!file} value={text} placeholder="Type a message..." onChange={(event) => setText(event.target.value)} />
        <button className="dark" type="submit"><Send size={18} /></button>
      </form>
      {file && <FilePreview file={file} onClear={() => setFile(null)} />}
    </div>
  );
}

function PaymentPage({ request, onBack, onComplete }) {
  const [state, setState] = useState(request.status === "paid" ? "paid" : "ready");

  async function payNow() {
    setState("processing");
    await onComplete(request);
    setState("paid");
  }

  return (
    <section className="payment-page">
      <button className="ghost-link" type="button" onClick={onBack}>Back to chat</button>
      <div className="payment-checkout">
        <article className="payment-summary">
          <p className="eyebrow"><Shield size={16} /> Secure payment</p>
          <h1>Complete your booking payment</h1>
          <div className="summary-amount">Rs {request.amount}</div>
          <p>{request.description || "Video editing service"}</p>
          <dl>
            <div><dt>Milestone</dt><dd>{request.milestone === "remaining" ? "Remaining 50%" : "Advance 50%"}</dd></div>
            <div><dt>Status</dt><dd><PaymentStatus status={state === "ready" ? request.status : state} /></dd></div>
            <div><dt>Due date</dt><dd>{request.dueDate || "Discussed in chat"}</dd></div>
          </dl>
        </article>

        <article className="payment-methods">
          <h2>Scan QR code to pay</h2>
          <div className="qr-payment-box">
            <img src={PAYMENT_QR_SRC} alt="UPI payment QR code" />
            <p>Scan this QR code with any UPI app and complete the payment.</p>
          </div>
          {state === "processing" && <div className="processing-loader"><span></span> Updating payment status...</div>}
          {state === "paid" || request.status === "paid" ? (
            <div className="payment-success-screen">
              <CheckCircle2 size={46} />
              <strong>Payment Successful</strong>
              <p>Amount paid: Rs {request.amount}</p>
              <small>Transaction ID: {request.transactionId || "Generated after verification"}</small>
              <small>{formatDateTime(request.paidAt || new Date().toISOString())}</small>
            </div>
          ) : (
            <button className="pay-now-button" type="button" onClick={payNow}>
              I have paid Rs {request.amount}
            </button>
          )}
        </article>
      </div>
    </section>
  );
}

function PaymentStatus({ status = "requested" }) {
  const normalized = status === "requested" ? "pending" : status;
  const icons = {
    pending: Clock3,
    processing: Clock3,
    paid: CheckCircle2,
    failed: X,
    cancelled: AlertFallback
  };
  const Icon = icons[normalized] || Clock3;
  return <span className={`status-pill status-${normalized}`}><Icon size={14} /> {normalized}</span>;
}

function AlertFallback(props) {
  return <X {...props} />;
}

function FilePreview({ file, onClear }) {
  const url = file.type.startsWith("image/") ? URL.createObjectURL(file) : "";
  return (
    <div className="file-preview">
      {url ? <img src={url} alt="" /> : fileTypeIcon(file.type)}
      <div>
        <strong>{file.name}</strong>
        <small>{file.type || "document"} - {formatFileSize(file.size)}</small>
      </div>
      <button type="button" onClick={onClear} aria-label="Remove attachment"><X size={15} /></button>
    </div>
  );
}

function FileBubble({ file }) {
  if (!file) return null;
  const href = fileHref(file);
  return (
    <a className="file-bubble" href={href} target="_blank" rel="noreferrer">
      {file.mimeType?.startsWith("image/") ? <img src={href} alt="" /> : fileIcon(file)}
      <span>{file.originalName}</span>
      <small>{formatFileSize(file.size)}</small>
    </a>
  );
}

function fileHref(file) {
  return `${import.meta.env.VITE_API_URL || "http://localhost:4000/api"}${file.url.replace("/api", "")}`;
}

function fileIcon(file) {
  return fileTypeIcon(file?.mimeType || "");
}

function fileTypeIcon(type) {
  if (type.startsWith("image/")) return <ImageIcon size={18} />;
  if (type.startsWith("video/")) return <Video size={18} />;
  if (type.startsWith("audio/")) return <Volume2 size={18} />;
  return <FileText size={18} />;
}

function formatFileSize(size = 0) {
  if (!size) return "Original quality";
  if (size > 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function initials(name) {
  return String(name || "JR")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "JR";
}

function upsertConversation(conversations, conversation) {
  const rest = conversations.filter((item) => item.id !== conversation.id);
  return [conversation, ...rest].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}
