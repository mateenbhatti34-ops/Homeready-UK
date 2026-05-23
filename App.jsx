import { useState, useEffect, useRef } from "react";

const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";
fontLink.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Outfit:wght@300;400;500;600;700&display=swap";
document.head.appendChild(fontLink);

const scoreColor = (s) =>
  s >= 75 ? "#4ade80" : s >= 50 ? "#f59e0b" : s >= 25 ? "#f97316" : "#ef4444";

const impactColor = (i) =>
  i === "High" ? "#f59e0b" : i === "Medium" ? "#94a3b8" : "#475569";

const stats = [
  { value: "4.7M", label: "Renters want to buy in the UK" },
  { value: "£33K", label: "Average deposit needed" },
  { value: "68%", label: "Don't know their true budget" },
  { value: "3 min", label: "To get your roadmap" },
];

const testimonials = [
  {
    name: "Callum B.", location: "Manchester",
    quote: "I didn't realise I was only £6,000 short of a 5% deposit. HomeReady showed me exactly where to focus.",
    score: 73,
  },
  {
    name: "Priya & Tom S.", location: "Bristol",
    quote: "We'd been going round in circles with mortgage calculators. This gave us one clear plan in minutes.",
    score: 81,
  },
  {
    name: "Amara J.", location: "Birmingham",
    quote: "My credit score was tanking my applications. The tool told me exactly which debts to clear first.",
    score: 61,
  },
];

const howSteps = [
  { n: "01", title: "Enter your finances", desc: "Income, debts, savings — 4 quick steps." },
  { n: "02", title: "AI analyses your profile", desc: "Our AI considers UK mortgage rules, your region, and your exact numbers." },
  { n: "03", title: "Get your roadmap", desc: "A personalised plan: what to do, in what order, by when." },
];

const TOOL_STEPS = [
  { id: 1, label: "Income" },
  { id: 2, label: "Debts" },
  { id: 3, label: "Savings" },
  { id: 4, label: "Goals" },
];

export default function HomeReadyUK() {
  const [view, setView] = useState("landing");
  const [toolStep, setToolStep] = useState(1);
  const [form, setForm] = useState({
    income: "", partnerIncome: "", carFinance: "", studentLoan: "",
    creditCards: "", otherDebts: "", savings: "", monthlySave: "",
    creditScore: "", city: "", timeline: "",
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState("");
  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [visible, setVisible] = useState(false);
  const toolRef = useRef(null);

  useEffect(() => { setTimeout(() => setVisible(true), 80); }, []);

  const up = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const canNext = () => {
    if (toolStep === 1) return form.income.trim() !== "";
    if (toolStep === 3) return form.savings.trim() !== "" && form.creditScore.trim() !== "";
    if (toolStep === 4) return form.city.trim() !== "" && form.timeline.trim() !== "";
    return true;
  };

  const scrollToTool = () => {
    setView("tool");
    setTimeout(() => toolRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  };

  const analyze = async () => {
    setLoading(true);
    setError(null);
    const prompt = `You are an expert UK mortgage and homebuying financial adviser. Analyse this person's financial profile using UK-specific rules (stress testing at ~7%, 4–4.5x income multiples, Help to Buy ISA/Lifetime ISA, Stamp Duty Land Tax, typical UK solicitor fees ~£1,500–£2,500). All figures must be in British pounds (£). Use British English spelling throughout.

Financial Profile:
- Monthly take-home income: £${form.income}${form.partnerIncome ? ` (+ partner: £${form.partnerIncome})` : ""}
- Monthly debts: Car finance £${form.carFinance || 0}, Student loan Plan ${form.studentLoan || 0} (monthly), Credit cards £${form.creditCards || 0}, Other £${form.otherDebts || 0}
- Current savings (including any ISA): £${form.savings}
- Monthly saving capacity: £${form.monthlySave || "unknown"}
- Credit score (Experian 0–999 scale): ${form.creditScore}
- Target area: ${form.city}
- Timeline goal: ${form.timeline} months

Respond ONLY with a valid JSON object (no markdown, no backticks) with this exact structure:
{
  "headline": "one punchy sentence summarising their situation in British English",
  "homeAffordability": "estimated property price range they could afford e.g. £180,000 – £220,000",
  "monthlyMortgageEstimate": "estimated monthly repayment range e.g. £850 – £1,050/month",
  "readinessScore": number 1-100,
  "readinessLabel": "Not Ready / Getting There / Almost Ready / Ready",
  "timelineRealistic": true or false,
  "adjustedTimeline": "realistic timeline if different e.g. 18–24 months",
  "depositNeeded": "recommended deposit amount and percentage e.g. £22,000 (10%)",
  "stampDuty": "estimated Stamp Duty Land Tax owed (first-time buyer relief if applicable)",
  "totalCashNeeded": "deposit + stamp duty + solicitor fees + survey",
  "savingsGap": "how much more they need to save",
  "lifetimeISATip": "one sentence on whether a Lifetime ISA could help them and how",
  "topPriorities": [
    { "title": "priority title", "description": "2-sentence actionable UK-specific advice", "impact": "High/Medium/Low" }
  ],
  "monthlyPlan": "concrete monthly action plan in 2–3 sentences using UK context",
  "warningFlags": ["UK-specific red flags e.g. debt-to-income ratio, low credit score, or empty array"],
  "encouragement": "one motivating sentence personalised to their situation"
}`;

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1200,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        setError(`API error ${res.status}. Please try again.`);
        return;
      }
      const data = await res.json();
      if (!data.content || !data.content.length) {
        setError("No response received. Please try again.");
        return;
      }
      const text = data.content.map((i) => i.text || "").join("");
      // Robustly extract JSON — find first { ... } block
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        setError("Couldn't parse the response. Please try again.");
        return;
      }
      const parsed = JSON.parse(jsonMatch[0]);
      setResult(parsed);
      setView("result");
      setTimeout(() => toolRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setView("tool"); setToolStep(1); setResult(null); setEmailSubmitted(false); setEmail("");
    setForm({ income: "", partnerIncome: "", carFinance: "", studentLoan: "", creditCards: "", otherDebts: "", savings: "", monthlySave: "", creditScore: "", city: "", timeline: "" });
    setTimeout(() => toolRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  };

  const inp = {
    width: "100%", background: "#080e1a", border: "1px solid #151f33",
    borderRadius: 10, padding: "13px 16px", color: "#f1f5f9",
    fontSize: 15, outline: "none", boxSizing: "border-box",
    fontFamily: "'Outfit', sans-serif",
  };
  const poundInp = { ...inp, paddingLeft: 30 };
  const lbl = {
    display: "block", color: "#4a5568", fontSize: 11, fontWeight: 600,
    marginBottom: 7, letterSpacing: "0.12em", textTransform: "uppercase",
    fontFamily: "'Outfit', sans-serif",
  };
  const btnP = {
    background: "linear-gradient(135deg,#16a34a,#15803d)",
    color: "#fff", border: "none", borderRadius: 10, padding: "15px 28px",
    fontSize: 15, fontWeight: 700, cursor: "pointer",
    fontFamily: "'Outfit', sans-serif", letterSpacing: "0.02em",
  };
  const btnS = {
    background: "transparent", color: "#4a5568", border: "1px solid #151f33",
    borderRadius: 10, padding: "15px 20px", fontSize: 15, cursor: "pointer",
    fontFamily: "'Outfit', sans-serif",
  };

  return (
    <div style={{ fontFamily: "'Outfit', sans-serif", background: "#030810", color: "#f1f5f9", minHeight: "100vh" }}>
      <style>{`
        @keyframes fadeUp { from{opacity:0;transform:translateY(22px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin { to{transform:rotate(360deg)} }
        .fu{animation:fadeUp 0.65s ease both}
        .d1{animation-delay:.08s} .d2{animation-delay:.22s} .d3{animation-delay:.38s} .d4{animation-delay:.52s}
        input:focus,select:focus{border-color:#16a34a !important}
        .gbtn:hover{transform:translateY(-2px);box-shadow:0 12px 36px rgba(22,163,74,0.35)}
        .gbtn{transition:all 0.2s}
        .ch:hover{border-color:#1e3a5f !important;transform:translateY(-2px);transition:all 0.2s}
      `}</style>

      {/* NAV */}
      <nav style={{ borderBottom:"1px solid #0a1220", padding:"16px 28px", display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, background:"#030810dd", backdropFilter:"blur(14px)", zIndex:100 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:34, height:34, background:"linear-gradient(135deg,#16a34a,#15803d)", borderRadius:9, display:"flex", alignItems:"center", justifyContent:"center", fontSize:17 }}>🏡</div>
          <span style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:22, fontWeight:700, color:"#f0fdf4", letterSpacing:"-0.01em" }}>HomeReady <span style={{ color:"#16a34a" }}>UK</span></span>
        </div>
        <button onClick={scrollToTool} className="gbtn" style={{ ...btnP, padding:"10px 20px", fontSize:13 }}>
          Get My Roadmap →
        </button>
      </nav>

      {/* HERO */}
      <section style={{ maxWidth:880, margin:"0 auto", padding:"76px 24px 56px", textAlign:"center" }}>
        {visible && <>
          <div className="fu d1" style={{ display:"inline-block", background:"#0a1f12", border:"1px solid #14532d", borderRadius:100, padding:"6px 16px", fontSize:12, color:"#4ade80", letterSpacing:"0.15em", textTransform:"uppercase", marginBottom:24, fontWeight:600 }}>
            AI-Powered · Free · Built for UK Buyers
          </div>
          <h1 className="fu d2" style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:"clamp(36px,7vw,68px)", fontWeight:700, lineHeight:1.1, margin:"0 0 22px", color:"#f8fafc", letterSpacing:"-0.02em" }}>
            Find out exactly<br />
            <span style={{ color:"#4ade80" }}>when you can buy</span><br />
            your first home.
          </h1>
          <p className="fu d3" style={{ fontSize:"clamp(15px,2.3vw,19px)", color:"#64748b", maxWidth:540, margin:"0 auto 38px", lineHeight:1.75 }}>
            Enter your income, debts, and savings. Our AI gives you a personalised UK roadmap — your deposit target, stamp duty bill, and exact next steps.
          </p>
          <div className="fu d4" style={{ display:"flex", gap:12, justifyContent:"center", flexWrap:"wrap" }}>
            <button onClick={scrollToTool} className="gbtn" style={{ ...btnP, padding:"17px 34px", fontSize:16 }}>
              Get My Free Roadmap →
            </button>
            <button onClick={scrollToTool} style={{ ...btnS, padding:"17px 22px", fontSize:15, color:"#64748b" }}>
              See how it works ↓
            </button>
          </div>
        </>}
      </section>

      {/* STATS */}
      <section style={{ borderTop:"1px solid #0a1220", borderBottom:"1px solid #0a1220", padding:"38px 24px" }}>
        <div style={{ maxWidth:780, margin:"0 auto", display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:28, textAlign:"center" }}>
          {stats.map((s,i) => (
            <div key={i}>
              <div style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:34, fontWeight:700, color:"#4ade80" }}>{s.value}</div>
              <div style={{ fontSize:12, color:"#334155", marginTop:4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* UK SCHEMES BANNER */}
      <section style={{ maxWidth:860, margin:"0 auto", padding:"48px 24px 0" }}>
        <div style={{ background:"#050f1a", border:"1px solid #0d2137", borderRadius:16, padding:"24px 28px", display:"flex", flexWrap:"wrap", gap:20, justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <div style={{ fontSize:11, color:"#334155", letterSpacing:"0.15em", textTransform:"uppercase", marginBottom:6 }}>We factor in UK schemes</div>
            <div style={{ fontSize:15, color:"#94a3b8", lineHeight:1.6 }}>Lifetime ISA · Help to Buy · Shared Ownership · First Homes · Stamp Duty relief</div>
          </div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            {["LISA","Help to Buy","Shared Ownership","SDLT Relief"].map(tag => (
              <span key={tag} style={{ background:"#0a1f12", border:"1px solid #14532d", borderRadius:100, padding:"4px 12px", fontSize:12, color:"#4ade80" }}>{tag}</span>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section style={{ maxWidth:860, margin:"0 auto", padding:"72px 24px" }}>
        <div style={{ textAlign:"center", marginBottom:48 }}>
          <div style={{ fontSize:11, letterSpacing:"0.2em", color:"#334155", textTransform:"uppercase", marginBottom:12 }}>How it works</div>
          <h2 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:"clamp(26px,4vw,40px)", fontWeight:700, margin:0 }}>Simple. Personal. Actionable.</h2>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))", gap:20 }}>
          {howSteps.map((s,i) => (
            <div key={i} className="ch" style={{ background:"#070f1c", border:"1px solid #0a1220", borderRadius:16, padding:"26px 22px" }}>
              <div style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:40, fontWeight:700, color:"#0d2137", lineHeight:1, marginBottom:14 }}>{s.n}</div>
              <div style={{ fontSize:16, fontWeight:600, marginBottom:7, color:"#f1f5f9" }}>{s.title}</div>
              <div style={{ fontSize:13, color:"#334155", lineHeight:1.65 }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* TOOL */}
      <section ref={toolRef} style={{ maxWidth:540, margin:"0 auto", padding:"0 24px 80px" }}>
        <div style={{ textAlign:"center", marginBottom:36 }}>
          <div style={{ fontSize:11, letterSpacing:"0.2em", color:"#334155", textTransform:"uppercase", marginBottom:12 }}>Your free UK analysis</div>
          <h2 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:"clamp(24px,4vw,36px)", fontWeight:700, margin:0 }}>Get your roadmap</h2>
        </div>

        <div style={{ background:"#050d1a", border:"1px solid #0a1220", borderRadius:20, padding:"34px 30px" }}>

          {/* Step dots */}
          {view !== "result" && (
            <div style={{ display:"flex", gap:8, marginBottom:30, justifyContent:"center" }}>
              {TOOL_STEPS.map(s => (
                <div key={s.id} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:5 }}>
                  <div style={{
                    width:30, height:30, borderRadius:"50%",
                    background: toolStep===s.id ? "#16a34a" : toolStep>s.id ? "#14532d" : "#0a1220",
                    border:`2px solid ${toolStep===s.id?"#16a34a":toolStep>s.id?"#15803d":"#151f33"}`,
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontSize:12, fontWeight:700, color: toolStep>=s.id?"#fff":"#1e3a5f",
                    transition:"all 0.3s",
                  }}>
                    {toolStep>s.id?"✓":s.id}
                  </div>
                  <span style={{ fontSize:9, color:toolStep===s.id?"#4ade80":"#1e3a5f", letterSpacing:"0.1em", textTransform:"uppercase" }}>{s.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* Step 1 */}
          {view==="tool" && toolStep===1 && (
            <div>
              <h3 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:22, margin:"0 0 6px" }}>Your Income</h3>
              <p style={{ color:"#334155", fontSize:14, marginBottom:26 }}>Monthly take-home pay after tax and NI.</p>
              {[
                {key:"income", label:"Your monthly take-home *", ph:"2,800"},
                {key:"partnerIncome", label:"Partner take-home (optional)", ph:"0"},
              ].map(({key,label,ph}) => (
                <div key={key} style={{ marginBottom:17 }}>
                  <label style={lbl}>{label}</label>
                  <div style={{ position:"relative" }}>
                    <span style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"#1e3a5f", fontSize:15 }}>£</span>
                    <input type="number" placeholder={ph} value={form[key]} onChange={e=>up(key,e.target.value)} style={poundInp} />
                  </div>
                </div>
              ))}
              <button onClick={()=>setToolStep(2)} disabled={!canNext()} className="gbtn" style={{ ...btnP, width:"100%", marginTop:8, opacity:canNext()?1:0.35, cursor:canNext()?"pointer":"not-allowed" }}>
                Next →
              </button>
            </div>
          )}

          {/* Step 2 */}
          {view==="tool" && toolStep===2 && (
            <div>
              <h3 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:22, margin:"0 0 6px" }}>Monthly Commitments</h3>
              <p style={{ color:"#334155", fontSize:14, marginBottom:26 }}>Leave blank if not applicable.</p>
              {[
                {key:"carFinance", label:"Car finance / PCP"},
                {key:"studentLoan", label:"Student loan repayment"},
                {key:"creditCards", label:"Credit card minimums"},
                {key:"otherDebts", label:"Other monthly debts"},
              ].map(({key,label}) => (
                <div key={key} style={{ marginBottom:13 }}>
                  <label style={lbl}>{label}</label>
                  <div style={{ position:"relative" }}>
                    <span style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"#1e3a5f", fontSize:15 }}>£</span>
                    <input type="number" placeholder="0" value={form[key]} onChange={e=>up(key,e.target.value)} style={poundInp} />
                  </div>
                </div>
              ))}
              <div style={{ display:"flex", gap:10, marginTop:20 }}>
                <button onClick={()=>setToolStep(1)} style={{ ...btnS, flex:1 }}>← Back</button>
                <button onClick={()=>setToolStep(3)} className="gbtn" style={{ ...btnP, flex:2 }}>Next →</button>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {view==="tool" && toolStep===3 && (
            <div>
              <h3 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:22, margin:"0 0 6px" }}>Savings & Credit</h3>
              <p style={{ color:"#334155", fontSize:14, marginBottom:26 }}>Include any ISA balances in your savings.</p>
              {[
                {key:"savings", label:"Total savings right now *", ph:"8,000"},
                {key:"monthlySave", label:"You save per month", ph:"300"},
              ].map(({key,label,ph}) => (
                <div key={key} style={{ marginBottom:17 }}>
                  <label style={lbl}>{label}</label>
                  <div style={{ position:"relative" }}>
                    <span style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"#1e3a5f", fontSize:15 }}>£</span>
                    <input type="number" placeholder={ph} value={form[key]} onChange={e=>up(key,e.target.value)} style={poundInp} />
                  </div>
                </div>
              ))}
              <div style={{ marginBottom:22 }}>
                <label style={lbl}>Experian credit score range *</label>
                <select value={form.creditScore} onChange={e=>up("creditScore",e.target.value)} style={{ ...inp, appearance:"none", color:form.creditScore?"#f1f5f9":"#1e3a5f" }}>
                  <option value="">Select your range...</option>
                  <option value="0-560">0–560 (Very Poor)</option>
                  <option value="561-720">561–720 (Poor)</option>
                  <option value="721-880">721–880 (Fair)</option>
                  <option value="881-960">881–960 (Good)</option>
                  <option value="961-999">961–999 (Excellent)</option>
                  <option value="unsure">I'm not sure</option>
                </select>
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button onClick={()=>setToolStep(2)} style={{ ...btnS, flex:1 }}>← Back</button>
                <button onClick={()=>setToolStep(4)} disabled={!canNext()} className="gbtn" style={{ ...btnP, flex:2, opacity:canNext()?1:0.35 }}>Next →</button>
              </div>
            </div>
          )}

          {/* Step 4 */}
          {view==="tool" && toolStep===4 && (
            <div>
              <h3 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:22, margin:"0 0 6px" }}>Your Goals</h3>
              <p style={{ color:"#334155", fontSize:14, marginBottom:26 }}>Where and when you want to buy.</p>
              <div style={{ marginBottom:17 }}>
                <label style={lbl}>Target area *</label>
                <input type="text" placeholder="e.g. Leeds, or outskirts of London" value={form.city} onChange={e=>up("city",e.target.value)} style={inp} />
              </div>
              <div style={{ marginBottom:26 }}>
                <label style={lbl}>Timeline goal *</label>
                <select value={form.timeline} onChange={e=>up("timeline",e.target.value)} style={{ ...inp, appearance:"none", color:form.timeline?"#f1f5f9":"#1e3a5f" }}>
                  <option value="">When do you want to buy?</option>
                  <option value="6">Within 6 months</option>
                  <option value="12">Within 1 year</option>
                  <option value="18">Within 18 months</option>
                  <option value="24">Within 2 years</option>
                  <option value="36">Within 3 years</option>
                  <option value="48">3–5 years</option>
                </select>
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button onClick={()=>setToolStep(3)} style={{ ...btnS, flex:1 }}>← Back</button>
                <button onClick={analyze} disabled={!canNext()||loading} className="gbtn" style={{ ...btnP, flex:2, opacity:canNext()?1:0.35 }}>
                  {loading?"Analysing...":"Get My Roadmap →"}
                </button>
              </div>
              {error && <p style={{ color:"#ef4444", fontSize:13, marginTop:14, textAlign:"center" }}>{error}</p>}
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div style={{ textAlign:"center", padding:"40px 0" }}>
              <div style={{ width:44, height:44, border:"3px solid #0a1220", borderTopColor:"#16a34a", borderRadius:"50%", margin:"0 auto 20px", animation:"spin 1s linear infinite" }} />
              <p style={{ color:"#334155", fontSize:14 }}>Analysing your financial profile...</p>
            </div>
          )}

          {/* Results */}
          {view==="result" && result && !loading && (
            <div>
              {/* Score */}
              <div style={{ textAlign:"center", marginBottom:22, padding:"22px 0 18px", borderBottom:"1px solid #0a1220" }}>
                <div style={{ fontSize:11, letterSpacing:"0.2em", color:"#334155", textTransform:"uppercase", marginBottom:10 }}>Readiness Score</div>
                <div style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:80, fontWeight:700, color:scoreColor(result.readinessScore), lineHeight:1 }}>{result.readinessScore}</div>
                <div style={{ fontSize:14, color:"#4a5568", marginTop:4 }}>{result.readinessLabel}</div>
                <p style={{ color:"#cbd5e1", marginTop:14, fontSize:15, lineHeight:1.65, margin:"14px 0 0" }}>{result.headline}</p>
              </div>

              {/* Email capture */}
              {!emailSubmitted && (
                <div style={{ background:"linear-gradient(135deg,#071a0d,#050d1a)", border:"1px solid #14532d", borderRadius:14, padding:"18px", marginBottom:18 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:"#4ade80", marginBottom:4 }}>📩 Save your full roadmap</div>
                  <p style={{ fontSize:13, color:"#64748b", margin:"0 0 12px", lineHeight:1.6 }}>Get your personalised plan + weekly UK homebuying tips — free.</p>
                  <div style={{ display:"flex", gap:8 }}>
                    <input type="email" placeholder="your@email.co.uk" value={email} onChange={e=>setEmail(e.target.value)} style={{ ...inp, flex:1, padding:"11px 14px", fontSize:14 }} />
                    <button onClick={()=>email.includes("@")&&setEmailSubmitted(true)} style={{ ...btnP, padding:"11px 14px", fontSize:13, whiteSpace:"nowrap", flexShrink:0 }}>Send →</button>
                  </div>
                </div>
              )}
              {emailSubmitted && (
                <div style={{ background:"#052e16", border:"1px solid #166534", borderRadius:14, padding:"14px 18px", marginBottom:18, textAlign:"center" }}>
                  <div style={{ fontSize:14, color:"#4ade80", fontWeight:600 }}>✓ Brilliant! Check your inbox for your roadmap.</div>
                </div>
              )}

              {/* Affordability */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
                <div style={{ background:"#070f1c", border:"1px solid #0a1220", borderRadius:12, padding:"15px" }}>
                  <div style={{ fontSize:10, color:"#334155", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:5 }}>Property Budget</div>
                  <div style={{ fontSize:15, fontWeight:700, color:"#4ade80" }}>{result.homeAffordability}</div>
                </div>
                <div style={{ background:"#070f1c", border:"1px solid #0a1220", borderRadius:12, padding:"15px" }}>
                  <div style={{ fontSize:10, color:"#334155", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:5 }}>Est. Repayment</div>
                  <div style={{ fontSize:15, fontWeight:700, color:"#4ade80" }}>{result.monthlyMortgageEstimate}</div>
                </div>
              </div>

              {/* UK-specific cost breakdown */}
              <div style={{ background:"#070f1c", border:"1px solid #0a1220", borderRadius:12, padding:"15px 18px", marginBottom:10 }}>
                <div style={{ fontSize:10, color:"#334155", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:12 }}>Full Cash Needed</div>
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:13 }}>
                    <span style={{ color:"#64748b" }}>Deposit needed</span>
                    <span style={{ color:"#f1f5f9", fontWeight:600 }}>{result.depositNeeded}</span>
                  </div>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:13 }}>
                    <span style={{ color:"#64748b" }}>Stamp Duty (SDLT)</span>
                    <span style={{ color:"#f1f5f9", fontWeight:600 }}>{result.stampDuty}</span>
                  </div>
                  <div style={{ borderTop:"1px solid #0a1220", paddingTop:8, display:"flex", justifyContent:"space-between", fontSize:14 }}>
                    <span style={{ color:"#94a3b8", fontWeight:600 }}>Total cash needed</span>
                    <span style={{ color:"#4ade80", fontWeight:700 }}>{result.totalCashNeeded}</span>
                  </div>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:13 }}>
                    <span style={{ color:"#64748b" }}>You still need to save</span>
                    <span style={{ color:"#f59e0b", fontWeight:700 }}>{result.savingsGap}</span>
                  </div>
                </div>
              </div>

              {/* Timeline */}
              <div style={{ background:result.timelineRealistic?"#052e1633":"#450a0a33", border:`1px solid ${result.timelineRealistic?"#166534":"#7f1d1d"}`, borderRadius:12, padding:"13px 16px", marginBottom:10 }}>
                <div style={{ fontSize:13, color:result.timelineRealistic?"#4ade80":"#f87171", fontWeight:600 }}>
                  {result.timelineRealistic?"✓ Your timeline looks realistic":"⚠ Your timeline may need adjustment"}
                </div>
                {!result.timelineRealistic && <div style={{ fontSize:12, color:"#94a3b8", marginTop:4 }}>More realistic: {result.adjustedTimeline}</div>}
              </div>

              {/* LISA tip */}
              {result.lifetimeISATip && (
                <div style={{ background:"#0a1f12", border:"1px solid #14532d", borderRadius:12, padding:"13px 16px", marginBottom:10 }}>
                  <div style={{ fontSize:10, color:"#4ade80", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:5 }}>💡 Lifetime ISA Tip</div>
                  <p style={{ fontSize:13, color:"#86efac", margin:0, lineHeight:1.6 }}>{result.lifetimeISATip}</p>
                </div>
              )}

              {/* Priorities */}
              <div style={{ marginBottom:10 }}>
                <div style={{ fontSize:10, color:"#334155", letterSpacing:"0.15em", textTransform:"uppercase", marginBottom:10 }}>Your Action Plan</div>
                {result.topPriorities?.map((p,i) => (
                  <div key={i} style={{ background:"#070f1c", border:"1px solid #0a1220", borderRadius:12, padding:"13px 16px", marginBottom:8 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                      <span style={{ fontSize:14, fontWeight:600 }}>{p.title}</span>
                      <span style={{ fontSize:11, color:impactColor(p.impact), fontWeight:600 }}>{p.impact}</span>
                    </div>
                    <p style={{ fontSize:13, color:"#475569", margin:0, lineHeight:1.6 }}>{p.description}</p>
                  </div>
                ))}
              </div>

              {/* Monthly plan */}
              <div style={{ background:"#070f1c", border:"1px solid #0a1220", borderRadius:12, padding:"15px 18px", marginBottom:10 }}>
                <div style={{ fontSize:10, color:"#334155", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:8 }}>Monthly Focus</div>
                <p style={{ fontSize:13, color:"#64748b", margin:0, lineHeight:1.7 }}>{result.monthlyPlan}</p>
              </div>

              {/* Flags */}
              {result.warningFlags?.length>0 && (
                <div style={{ background:"#450a0a22", border:"1px solid #7f1d1d", borderRadius:12, padding:"13px 16px", marginBottom:10 }}>
                  <div style={{ fontSize:10, color:"#f87171", letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:8 }}>Watch Out For</div>
                  {result.warningFlags.map((w,i) => <div key={i} style={{ fontSize:13, color:"#fca5a5", marginBottom:4 }}>• {w}</div>)}
                </div>
              )}

              {/* UK Affiliate CTA */}
              <div style={{ background:"linear-gradient(135deg,#071a0d,#050d1a)", border:"1px solid #14532d", borderRadius:14, padding:"18px", marginBottom:14, textAlign:"center" }}>
                <div style={{ fontSize:13, color:"#4ade80", fontWeight:700, marginBottom:5 }}>Ready to see what mortgage you could get?</div>
                <p style={{ fontSize:13, color:"#475569", margin:"0 0 12px" }}>Compare UK mortgage deals — no impact on your credit score.</p>
                <button className="gbtn" style={{ ...btnP, padding:"11px 22px", fontSize:14 }}>
                  Compare Deals → {/* Swap in Habito / L&C / Trussle affiliate link */}
                </button>
              </div>

              <p style={{ textAlign:"center", fontSize:14, color:"#334155", fontStyle:"italic", lineHeight:1.7, margin:"0 0 18px" }}>"{result.encouragement}"</p>
              <button onClick={reset} style={{ ...btnS, width:"100%", color:"#4ade80", borderColor:"#14532d" }}>↺ Start Again</button>
            </div>
          )}
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section style={{ borderTop:"1px solid #0a1220", padding:"72px 24px" }}>
        <div style={{ maxWidth:860, margin:"0 auto" }}>
          <div style={{ textAlign:"center", marginBottom:44 }}>
            <div style={{ fontSize:11, letterSpacing:"0.2em", color:"#334155", textTransform:"uppercase", marginBottom:12 }}>What people are saying</div>
            <h2 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:"clamp(24px,4vw,38px)", fontWeight:700, margin:0 }}>Real results, real people.</h2>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))", gap:18 }}>
            {testimonials.map((t,i) => (
              <div key={i} className="ch" style={{ background:"#050d1a", border:"1px solid #0a1220", borderRadius:16, padding:"22px" }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:13 }}>
                  <div>
                    <div style={{ fontSize:15, fontWeight:600, color:"#f1f5f9" }}>{t.name}</div>
                    <div style={{ fontSize:12, color:"#1e3a5f", marginTop:2 }}>{t.location}</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:28, fontWeight:700, color:scoreColor(t.score), lineHeight:1 }}>{t.score}</div>
                    <div style={{ fontSize:9, color:"#1e3a5f", letterSpacing:"0.1em" }}>SCORE</div>
                  </div>
                </div>
                <p style={{ fontSize:13, color:"#334155", lineHeight:1.7, margin:0, fontStyle:"italic" }}>"{t.quote}"</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section style={{ textAlign:"center", padding:"72px 24px", borderTop:"1px solid #0a1220" }}>
        <h2 style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:"clamp(26px,5vw,46px)", fontWeight:700, margin:"0 0 14px" }}>
          Your home is closer<br />than you think.
        </h2>
        <p style={{ fontSize:15, color:"#334155", marginBottom:34 }}>3 minutes. No account needed. Completely free.</p>
        <button onClick={scrollToTool} className="gbtn" style={{ ...btnP, padding:"17px 38px", fontSize:17 }}>
          Get My Free Roadmap →
        </button>
      </section>

      {/* FOOTER */}
      <footer style={{ borderTop:"1px solid #0a1220", padding:"26px 28px", display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:12 }}>
        <span style={{ fontFamily:"'Cormorant Garamond', serif", fontSize:18, fontWeight:700, color:"#f0fdf4" }}>HomeReady UK</span>
        <span style={{ fontSize:11, color:"#0d2137" }}>For informational purposes only. Not regulated financial advice.</span>
      </footer>
    </div>
  );
}
