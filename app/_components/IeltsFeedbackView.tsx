import { CRITERIA, BAND_LADDER, attemptBands, fmtBand, type CoachFeedback } from "@/app/_lib/ielts";

/** A band in a coloured circle. */
export function BandDial({ value, label, colour, note }: { value: number | null; label: string; colour: string; note?: string }) {
  const pct = value ? Math.max(0, Math.min(1, value / 9)) : 0;
  return (
    <div className="band-dial" style={{ ["--bc" as any]: colour, ["--bp" as any]: `${pct * 360}deg` }}>
      <div className="band-ring"><span>{fmtBand(value)}</span></div>
      <b>{label}</b>
      {note && <i>{note}</i>}
    </div>
  );
}

/** The four criterion bands and the overall band of an attempt. */
export function BandRow({ attempt }: { attempt: { feedback?: any; teacher_pron?: number | null } }) {
  const b = attemptBands(attempt);
  return (
    <div className="band-row">
      <BandDial value={b.overall} label="Overall" colour="#0f3d2e" note={b.withPron ? "all four criteria" : "estimate, without pronunciation"} />
      <BandDial value={b.fc} label="Fluency" colour={CRITERIA[0].colour} />
      <BandDial value={b.lr} label="Vocabulary" colour={CRITERIA[1].colour} />
      <BandDial value={b.gra} label="Grammar" colour={CRITERIA[2].colour} />
      <BandDial value={b.pr} label="Pronunciation" colour={CRITERIA[3].colour} note={b.pr ? "from your teacher" : "your teacher listens"} />
    </div>
  );
}

/** Everything the coach said about one attempt. */
export default function IeltsFeedbackView({ fb }: { fb: CoachFeedback }) {
  const crits = CRITERIA.filter((c) => c.id !== "pr") as typeof CRITERIA;
  return (
    <>
      {fb.summary && (
        <div className="card">
          <h3>The coach&rsquo;s summary</h3>
          <p style={{ margin: "6px 0 0" }}>{fb.summary}</p>
          {fb.next_focus && (
            <div className="ielts-focus"><b>Practise this next:</b> {fb.next_focus}</div>
          )}
        </div>
      )}

      <div className="card">
        <h3>Your road to band 8 and 9</h3>
        <p className="tiny muted" style={{ marginTop: 2 }}>For each criterion: where you are now, what band 8 needs, and what band 9 adds.</p>
        <div className="ladder">
          {crits.map((c) => {
            const k = c.id as "fc" | "lr" | "gra";
            const row = fb.criteria?.[k];
            return (
              <div className="ladder-crit" key={c.id} style={{ ["--lc" as any]: c.colour }}>
                <div className="spread">
                  <h4>{c.name}</h4>
                  <span className="ladder-band">Band {fmtBand(fb.bands?.[k])}</span>
                </div>
                {row?.now && <div className="ladder-step now"><span>Now</span><p>{row.now}</p></div>}
                {row?.to8 && <div className="ladder-step b8"><span>Band 8</span><p>{row.to8}</p></div>}
                {row?.to9 && <div className="ladder-step b9"><span>Band 9</span><p>{row.to9}</p></div>}
                <details className="tiny muted" style={{ marginTop: 6 }}>
                  <summary>What examiners listen for at 8 and 9</summary>
                  <p style={{ margin: "6px 0 0" }}><b>8:</b> {BAND_LADDER[c.id].b8}</p>
                  <p style={{ margin: "4px 0 0" }}><b>9:</b> {BAND_LADDER[c.id].b9}</p>
                </details>
              </div>
            );
          })}
        </div>
      </div>

      {fb.grammar.length > 0 && (
        <div className="card">
          <h3>Grammar: say it better</h3>
          <div className="fixes">
            {fb.grammar.map((g, i) => (
              <div className="fix" key={i}>
                <div className="fix-said"><span>You said</span>{g.said}</div>
                <div className="fix-better"><span>Better</span>{g.better}</div>
                {g.why && <p className="tiny muted">{g.why}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {fb.vocabulary.length > 0 && (
        <div className="card">
          <h3>Vocabulary upgrades</h3>
          <div className="fixes">
            {fb.vocabulary.map((g, i) => (
              <div className="fix" key={i}>
                <div className="fix-said"><span>You said</span>{g.said}</div>
                <div className="fix-better lex"><span>Band 8</span>{g.better}</div>
                {g.why && <p className="tiny muted">{g.why}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {(fb.idioms.length > 0 || fb.linking.length > 0) && (
        <div className="grid" style={{ marginBottom: 12 }}>
          {fb.idioms.length > 0 && (
            <div className="card" style={{ margin: 0 }}>
              <h3>Natural idioms for your answers</h3>
              <p className="tiny muted" style={{ marginTop: 2 }}>Use them only where they fit naturally: examiners reward accurate, natural idioms, not memorised ones.</p>
              <div className="idioms">
                {fb.idioms.map((d, i) => (
                  <div className="idiom" key={i}>
                    <b>{d.expression}</b>
                    {d.meaning && <span className="small muted"> · {d.meaning}</span>}
                    {d.example && <p className="small">&ldquo;{d.example}&rdquo;</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {fb.linking.length > 0 && (
            <div className="card" style={{ margin: 0 }}>
              <h3>Linking that sounds natural</h3>
              <div className="idioms">
                {fb.linking.map((d, i) => (
                  <div className="idiom" key={i}>
                    <b>{d.marker}</b>
                    {d.use && <p className="small">{d.use}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {fb.model && (
        <div className="card model-answer">
          <h3>Your weakest answer, as a band-9 speaker might say it</h3>
          {fb.model.question && <p className="ielts-q">{fb.model.question}</p>}
          <p className="model-text">{fb.model.answer}</p>
          <p className="tiny muted">Your ideas, upgraded. Read it aloud twice, then answer the same question again in your own words.</p>
        </div>
      )}
    </>
  );
}
