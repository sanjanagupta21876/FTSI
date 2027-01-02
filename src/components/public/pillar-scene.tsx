/*
 * One classroom for each pillar, drawn in that pillar's colour. The same six drawings are the rooms of the
 * school on the home page, the pictures on the cards and the picture at the top of each pillar page.
 * Light comes from the top left. Students wear one uniform in every room. Decoration only, so hidden from
 * screen readers.
 */
type Tone = { base: string; wall: string; floor: string; deep: string };

const TONES: Record<number, Tone> = {
  1: { base: "#a3238e", wall: "#f7dff2", floor: "#dca3d1", deep: "#5f1253" },
  2: { base: "#0077ae", wall: "#d6edf8", floor: "#8fc8e2", deep: "#0a4666" },
  3: { base: "#b85c00", wall: "#fdebd2", floor: "#eabd82", deep: "#6b3500" },
  4: { base: "#29307d", wall: "#dfe2f6", floor: "#a6abdb", deep: "#171b4d" },
  5: { base: "#00793a", wall: "#d8f0e1", floor: "#90cba7", deep: "#044a26" },
  6: { base: "#c50a16", wall: "#fde2e0", floor: "#eda5a1", deep: "#740710" },
};
const NAVY = "#12306b";
const ORANGE = "#f08a1c";
const GLOW = "#ffd27a";
const HAIR = "#211c26";
const SKIN = ["#8d5a3b", "#a8704b", "#c48d64"];

type Arm = [x: number, y: number];

/** Stands with the feet at (x, y). Arms are given as hand positions from the feet. */
function Person({ x, y, skin = 1, girl, adult, coat, left = [-15, -32], right = [15, -32], children }: { x: number; y: number; skin?: number; girl?: boolean; adult?: boolean; coat?: string; left?: Arm; right?: Arm; children?: React.ReactNode }) {
  const tone = SKIN[skin]!;
  const top = coat ?? "#ffffff";
  const limb = (from: Arm, to: Arm) => (
    <>
      <path d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}`} stroke={top} strokeWidth="6.5" strokeLinecap="round" />
      <circle cx={to[0]} cy={to[1]} r="3.6" fill={tone} />
    </>
  );
  return (
    <g transform={`translate(${x} ${y}) scale(${adult ? 1.2 : 1})`}>
      <ellipse cx="3" cy="0" rx="18" ry="3.5" fill="#000" opacity=".14" />
      {girl && <path d="M-11 -70q-5 14-3 24M11 -70q5 14 3 24" stroke={HAIR} strokeWidth="5" strokeLinecap="round" fill="none" />}
      <path d="M-9 -28h8v26h-8zM1 -28h8v26h-8z" fill={NAVY} />
      <path d="M-11 -3h10v4h-10zM1 -3h10v4h-10z" fill={HAIR} />
      {limb([-10, -49], left)}
      <path d="M-12 -46q0-9 9-9h6q9 0 9 9v20h-24z" fill={top} />
      <path d="M4 -55q8 0 8 9v20h-8z" fill="#000" opacity=".09" />
      {!coat && <path d="M-2.5 -55h5l1.5 14-4 5-4-5z" fill={ORANGE} />}
      {limb([10, -49], right)}
      <path d="M-3.5 -60h7v7h-7z" fill={tone} />
      <circle cx="0" cy="-67" r="10.5" fill={tone} />
      <path d="M-11 -66q-1-13 11-13t11 13q-4-6-9-6.500q-8 0-13 6.500z" fill={HAIR} />
      <circle cx="-3.5" cy="-65" r="1.3" fill={HAIR} />
      <circle cx="3.5" cy="-65" r="1.3" fill={HAIR} />
      <path d="M-3 -61q3 2.6 6 0" stroke={HAIR} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      {children}
    </g>
  );
}

const Desk = ({ x, y, w, color }: { x: number; y: number; w: number; color: string }) => (
  <g>
    <path d={`M${x + 6} ${y}h5v34h-5zM${x + w - 11} ${y}h5v34h-5z`} fill={color} />
    <rect x={x} y={y - 5} width={w} height="7" rx="2" fill="#fff" />
    <rect x={x} y={y - 1} width={w} height="3" rx="1.5" fill="#000" opacity=".14" />
  </g>
);

function AiRoom({ t }: { t: Tone }) {
  const nodes: Arm[] = [[118, 44], [118, 74], [150, 34], [150, 59], [150, 84], [184, 46], [184, 74]];
  const edges = [[0, 2], [0, 3], [1, 3], [1, 4], [0, 4], [1, 2], [2, 5], [3, 5], [3, 6], [4, 6], [2, 6], [4, 5]];
  return (
    <>
      <rect x="94" y="18" width="114" height="82" rx="5" fill={t.deep} />
      <rect x="99" y="23" width="104" height="72" rx="3" fill="#3b0b34" />
      <g stroke={t.floor} strokeWidth="1.6" opacity=".8">{edges.map(([a, b]) => <path key={`${a}${b}`} d={`M${nodes[a!]!.join(" ")}L${nodes[b!]!.join(" ")}`} />)}</g>
      {nodes.map(([x, y], i) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.5" fill={i > 4 ? ORANGE : i < 2 ? "#fff" : GLOW} />)}
      {/* robot */}
      <ellipse cx="253" cy="181" rx="33" ry="5" fill="#000" opacity=".14" />
      <path d="M232 168h14v12h-16q0-8 2-12zM260 168h14q2 4 2 12h-16z" fill={t.deep} />
      <rect x="226" y="116" width="54" height="54" rx="14" fill="#fff" />
      <path d="M264 116h2q14 0 14 14v26q0 14-14 14h-2z" fill={t.wall} />
      <rect x="238" y="130" width="30" height="20" rx="5" fill={t.base} />
      <path d="M243 140h5l3-6 4 11 3-5h5" stroke="#fff" strokeWidth="2" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M226 130q-16-2-20-18M280 130q12 4 11 22" stroke="#fff" strokeWidth="8" strokeLinecap="round" fill="none" />
      <circle cx="205" cy="109" r="6" fill={t.base} /><circle cx="291" cy="155" r="6" fill={t.base} />
      <path d="M253 76v-12" stroke={t.deep} strokeWidth="3" /><circle cx="253" cy="61" r="5" fill={ORANGE} />
      <rect x="225" y="74" width="56" height="38" rx="15" fill="#fff" />
      <rect x="232" y="81" width="42" height="23" rx="11" fill={t.deep} />
      <circle cx="244" cy="92" r="4" fill={GLOW} /><circle cx="262" cy="92" r="4" fill={GLOW} />
      <Person x={48} y={176} girl skin={1} right={[22, -42]} left={[-4, -40]} />
      <Desk x={30} y={146} w={92} color={t.deep} />
      <path d="M72 119h34l5 22H77z" fill={NAVY} /><path d="M77 138h40l3 4H78z" fill="#8d9bb5" />
      <Person x={166} y={184} skin={2} right={[30, -60]} />
    </>
  );
}

function CyberRoom({ t }: { t: Tone }) {
  return (
    <>
      <rect x="92" y="16" width="136" height="92" rx="6" fill={t.deep} />
      <rect x="98" y="22" width="124" height="80" rx="3" fill="#062c42" />
      <g stroke={t.base} strokeWidth="2" fill="none" opacity=".9"><path d="M98 42h26l8 8M222 42h-26l-8 8M98 84h22l10-8M222 84h-22l-10-8" /></g>
      <path d="M160 27l29 10v20q0 24-29 38q-29-14-29-38v-20z" fill="#fff" />
      <path d="M160 27l29 10v20q0 24-29 38z" fill={t.wall} />
      <rect x="147" y="56" width="26" height="21" rx="4" fill={t.base} />
      <path d="M152 56v-6q0-8 8-8t8 8v6" stroke={t.base} strokeWidth="4" fill="none" />
      <circle cx="160" cy="65" r="3" fill="#fff" /><path d="M158.5 66h3v6h-3z" fill="#fff" />
      <rect x="246" y="30" width="48" height="60" rx="3" fill="#fff" />
      <rect x="252" y="37" width="36" height="5" rx="2" fill={ORANGE} />
      <g fill={t.floor}><rect x="252" y="49" width="36" height="4" rx="2" /><rect x="252" y="58" width="28" height="4" rx="2" /><rect x="252" y="67" width="33" height="4" rx="2" /><rect x="252" y="76" width="22" height="4" rx="2" /></g>
      <circle cx="52" cy="48" r="20" fill="#fff" /><path d="M52 36v12l8 6" stroke={t.deep} strokeWidth="3" fill="none" strokeLinecap="round" />
      <Person x={74} y={176} skin={0} right={[16, -38]} left={[-14, -38]} />
      <Person x={246} y={176} girl skin={2} right={[14, -38]} left={[-16, -38]} />
      <Desk x={34} y={147} w={104} color={t.deep} /><Desk x={184} y={147} w={104} color={t.deep} />
      <rect x="88" y="115" width="38" height="25" rx="3" fill={NAVY} /><path d="M103 140h8v3h-8z" fill={NAVY} /><path d="M101 128l5 5 9-10" stroke={GLOW} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="194" y="115" width="38" height="25" rx="3" fill={NAVY} /><path d="M209 140h8v3h-8z" fill={NAVY} /><path d="M202 127h3m5 0h3m5 0h3" stroke={GLOW} strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

function InnovationRoom({ t }: { t: Tone }) {
  return (
    <>
      <path d="M160 0v26" stroke={t.deep} strokeWidth="3" />
      <circle cx="160" cy="54" r="42" fill={GLOW} opacity=".35" />
      <path d="M160 30q22 0 22 22q0 11-9 18v8h-26v-8q-9-7-9-18q0-22 22-22z" fill={GLOW} />
      <path d="M160 30q22 0 22 22q0 11-9 18v8h-7q6-26-6-48z" fill={ORANGE} opacity=".35" />
      <path d="M152 78v-16l8 6 8-6v16" stroke={t.base} strokeWidth="2.5" fill="none" strokeLinejoin="round" />
      <path d="M148 78h24v5h-24zM151 85h18v4h-18z" fill={t.deep} />
      <rect x="22" y="26" width="82" height="62" rx="4" fill={t.floor} />
      <g fill={t.deep} opacity=".28">{[34, 48, 62, 76, 90].flatMap((x) => [38, 51, 64, 77].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}</g>
      <path d="M38 36h16v8h-5v30h-6v-30h-5z" fill={t.deep} />
      <path d="M68 36l5 5v32h-6v-32z" fill="#fff" /><path d="M66 56h8v20h-8z" fill={ORANGE} />
      <circle cx="90" cy="46" r="8" fill="none" stroke="#fff" strokeWidth="4" /><path d="M90 54v20" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <rect x="220" y="24" width="78" height="54" rx="3" fill="#fff" />
      <path d="M232 66v-20l14-10 14 10v20zM268 40h20M268 50h20M268 60h13" stroke={t.base} strokeWidth="2.5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Person x={82} y={176} girl skin={0} right={[24, -42]}><path d="M-10 -71h20" stroke={t.base} strokeWidth="5" strokeLinecap="round" /></Person>
      <Person x={244} y={176} skin={1} left={[-26, -44]}><path d="M-10 -71h20" stroke={t.base} strokeWidth="5" strokeLinecap="round" /></Person>
      <Desk x={92} y={150} w={140} color={t.deep} />
      {/* wind turbine on a small rover */}
      <path d="M160 128v-26" stroke="#8d9bb5" strokeWidth="5" />
      <g fill="#fff" stroke={t.base} strokeWidth="1.5"><path d="M160 102q-7-12 0-24q7 12 0 24z" /><path d="M160 102q14 0 21 12q-14 0-21-12z" /><path d="M160 102q-14 0-21 12q14 0 21-12z" /></g>
      <circle cx="160" cy="102" r="4" fill={t.base} />
      <rect x="130" y="124" width="60" height="13" rx="4" fill={NAVY} /><rect x="136" y="128" width="18" height="4" rx="2" fill={GLOW} />
      <circle cx="141" cy="139" r="6.5" fill={HAIR} /><circle cx="179" cy="139" r="6.5" fill={HAIR} /><circle cx="141" cy="139" r="2.5" fill="#fff" /><circle cx="179" cy="139" r="2.5" fill="#fff" />
    </>
  );
}

function StartupRoom({ t }: { t: Tone }) {
  return (
    <>
      <rect x="128" y="20" width="106" height="78" rx="4" fill="#fff" />
      <path d="M140 84h82" stroke={t.floor} strokeWidth="3" strokeLinecap="round" />
      <g fill={t.floor}><rect x="146" y="66" width="12" height="16" /><rect x="164" y="56" width="12" height="26" /><rect x="182" y="46" width="12" height="36" /></g><rect x="200" y="34" width="12" height="48" fill={ORANGE} />
      <path d="M146 54l22-10 18-9 20-11" stroke={t.base} strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M197 24h10v10" stroke={t.base} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M142 98l-10 66M220 98l10 66" stroke={t.deep} strokeWidth="4" strokeLinecap="round" />
      <Person x={104} y={166} girl skin={1} right={[32, -76]} left={[-16, -36]} />
      {/* rocket model on a plinth */}
      <rect x="252" y="130" width="48" height="36" rx="2" fill={t.base} /><rect x="247" y="124" width="58" height="8" rx="2" fill="#fff" />
      <path d="M262 104l-10 12v8h12zM290 104l10 12v8h-12z" fill={ORANGE} />
      <path d="M276 50q17 18 17 46q0 15-5 26h-24q-5-11-5-26q0-28 17-46z" fill="#fff" />
      <path d="M276 50q17 18 17 46q0 15-5 26h-9q8-38-3-72z" fill={t.floor} opacity=".7" />
      <path d="M276 50q8 8 12.5 20h-25q4.5-12 12.5-20z" fill={t.base} />
      <circle cx="276" cy="88" r="7.5" fill={NAVY} /><circle cx="274" cy="86" r="2.5" fill="#fff" opacity=".8" />
      {/* a note with a padlock: protect the idea first */}
      <rect x="26" y="34" width="48" height="56" rx="3" fill="#fff" /><rect x="40" y="55" width="20" height="16" rx="3" fill={t.base} /><path d="M44 55v-5q0-6 6-6t6 6v5" stroke={t.base} strokeWidth="3.5" fill="none" />
      {/* jury, seen from behind */}
      {[[58, 2], [146, 0], [206, 1]].map(([x, s]) => <g key={x}><path d={`M${x! - 22} 200q0-20 16-22h12q16 2 16 22z`} fill={NAVY} /><circle cx={x} cy="168" r="13" fill={SKIN[s!]} /><path d={`M${x! - 14} 172q-2-19 14-19t14 19q-14 8-28 0z`} fill={HAIR} /></g>)}
    </>
  );
}

function IndustryRoom({ t }: { t: Tone }) {
  return (
    <>
      <rect x="40" y="18" width="240" height="98" rx="4" fill="#fff" />
      <rect x="46" y="24" width="228" height="86" fill="#bfe3ef" />
      <circle cx="238" cy="46" r="12" fill={GLOW} />
      <path d="M46 92q40-22 84-8t76-6 68 8v24h-228z" fill={t.floor} />
      <path d="M64 110v-36l20 12v-12l20 12v-12l20 12v24z" fill={t.base} /><path d="M70 74v-26h9v31M88 85v-29h9v24" fill={t.deep} />
      <g fill={GLOW}><rect x="72" y="93" width="8" height="8" /><rect x="88" y="93" width="8" height="8" /><rect x="104" y="93" width="8" height="8" /></g>
      <path d="M74 44q-5-9 4-11t10-4" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
      {/* campus with columns */}
      <path d="M186 74l33-16 33 16z" fill={t.deep} /><path d="M190 76h58v34h-58z" fill="#fff" /><g fill={t.floor}><rect x="196" y="79" width="6" height="31" /><rect x="209" y="79" width="6" height="31" /><rect x="223" y="79" width="6" height="31" /><rect x="236" y="79" width="6" height="31" /></g>
      <path d="M158 24v86" stroke="#fff" strokeWidth="6" />
      <Person x={124} y={182} adult coat={t.base} skin={2} right={[22, -40]}>
        <path d="M-13 -71q0-13 13-13t13 13z" fill={ORANGE} /><path d="M-15 -72h30v3.500h-30z" fill={ORANGE} /><path d="M-7 -40h14M-7 -33h14" stroke={GLOW} strokeWidth="3" />
      </Person>
      <Person x={176} y={182} girl skin={0} left={[-23, -46]} />
      <Person x={226} y={182} skin={1} left={[-12, -36]} right={[8, -36]}><rect x="-9" y="-44" width="16" height="12" rx="1.5" fill={ORANGE} /></Person>
      <Person x={64} y={180} skin={1} right={[16, -58]} />
    </>
  );
}

function CapacityRoom({ t }: { t: Tone }) {
  const flags = [18, 50, 82, 114, 146, 178, 210, 242, 274];
  return (
    <>
      <path d="M0 10q160 26 320 0" stroke={t.deep} strokeWidth="2" fill="none" />
      {flags.map((x, i) => { const y = 11 + 12 * (1 - ((x + 14 - 160) / 160) ** 2); return <path key={x} d={`M${x} ${y}h24l-12 19z`} fill={[t.base, ORANGE, "#fff"][i % 3]} />; })}
      <rect x="30" y="52" width="56" height="42" rx="2" fill={t.deep} /><rect x="35" y="57" width="46" height="32" fill="#fff" /><path d="M42 65h22M42 72h30" stroke={t.floor} strokeWidth="3" strokeLinecap="round" /><circle cx="72" cy="81" r="5" fill={ORANGE} />
      <rect x="234" y="52" width="56" height="42" rx="2" fill={t.deep} /><rect x="239" y="57" width="46" height="32" fill="#fff" /><path d="M246 65h22M246 72h30" stroke={t.floor} strokeWidth="3" strokeLinecap="round" /><circle cx="276" cy="81" r="5" fill={ORANGE} />
      <path d="M40 170h240l14 20H26z" fill={t.base} /><path d="M26 190h268v10H26z" fill={t.deep} />
      <rect x="134" y="126" width="52" height="48" rx="2" fill="#fff" /><path d="M170 126h14q2 0 2 2v44q0 2-2 2h-14z" fill={t.wall} /><rect x="128" y="120" width="64" height="8" rx="2" fill={t.deep} />
      <circle cx="160" cy="82" r="40" fill={GLOW} opacity=".4" />
      <path d="M141 66q-16-1-14 12t19 14M179 66q16-1 14 12t-19 14" stroke={ORANGE} strokeWidth="5" fill="none" />
      <path d="M138 58h44v16q0 24-22 28q-22-4-22-28z" fill={GLOW} /><path d="M166 58h16v16q0 24-22 28q8-18 6-44z" fill={ORANGE} />
      <path d="M156 100h8v10h-8z" fill={ORANGE} /><path d="M145 110h30v10h-30z" fill={NAVY} />
      <path d="M160 65l3.5 7 7.5 1-5.5 5.5 1.3 7.5-6.8-3.5-6.8 3.5 1.3-7.5-5.5-5.5 7.5-1z" fill="#fff" />
      <Person x={88} y={180} adult coat={NAVY} skin={1} right={[24, -50]} left={[-15, -32]} />
      <Person x={228} y={180} girl skin={2} left={[-16, -80]} right={[16, -80]} />
      <Person x={264} y={182} skin={0} left={[-5, -46]} right={[5, -46]} />
    </>
  );
}

const ROOMS = [AiRoom, CyberRoom, InnovationRoom, StartupRoom, IndustryRoom, CapacityRoom];

export function PillarScene({ number, className, style }: { number: number; className?: string; style?: React.CSSProperties }) {
  const t = TONES[number]!;
  const Room = ROOMS[number - 1]!;
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMax slice" className={className} style={style} aria-hidden focusable="false">
      <rect width="320" height="200" fill={t.wall} />
      <path d="M0 0h130L40 158H0z" fill="#fff" opacity=".35" />
      <path d="M0 156h320v44H0z" fill={t.floor} />
      <path d="M0 154h320v4H0z" fill="#fff" opacity=".7" />
      <Room t={t} />
    </svg>
  );
}
