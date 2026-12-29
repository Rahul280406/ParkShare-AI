import Image from "next/image";
import { cn, photoUrl } from "@/lib/format";
import type { ParkingType } from "@/lib/constants";

/** The owner's photo, or a plain drawing of the parking type when there is none. */
export function SpaceImage({ photo, type, covered, title, className, priority }: {
  photo: string | null; type: ParkingType; covered: boolean; title: string; className?: string; priority?: boolean;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-mint", className)}>
      {photo
        ? <Image src={photoUrl(photo)} alt={`Photo of ${title}`} fill sizes="(min-width: 768px) 480px, 100vw" className="object-cover" priority={priority} unoptimized />
        : <><SpaceArt type={type} covered={covered} /><span className="sr-only">Illustration. The owner has not added a photo.</span></>}
    </div>
  );
}

const Car = ({ x, y, c, r = 0 }: { x: number; y: number; c: string; r?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <rect x="-15" y="-29" width="30" height="58" rx="10" fill="#1d2a22" opacity=".13" transform="translate(3 4)" />
    <rect x="-15" y="-29" width="30" height="58" rx="10" fill={c} />
    <path d="M-10.5-13Q0-19 10.5-13L8.5-4h-17zM-8.5 12h17l2 7Q0 23-10.5 19z" fill="#26352c" opacity=".78" />
    <rect x="-9.5" y="-2.5" width="19" height="13" rx="3" fill="#fff" opacity=".18" />
  </g>
);
const Tree = ({ x, y, r = 20 }: { x: number; y: number; r?: number }) => (
  <g><circle cx={x + 3} cy={y + 4} r={r} fill="#1d2a22" opacity=".1" /><circle cx={x} cy={y} r={r} fill="#8fbf86" /><circle cx={x - r * 0.25} cy={y - r * 0.25} r={r * 0.6} fill="#a8d19c" /></g>
);
const Bays = ({ from, n, y, h = 82, stroke = "#fff" }: { from: number; n: number; y: number; h?: number; stroke?: string }) => (
  <g stroke={stroke} strokeWidth="3" strokeLinecap="round">{Array.from({ length: n + 1 }, (_, i) => <path key={i} d={`M${from + i * 50} ${y}v${h}`} />)}</g>
);
const Free = ({ x, y }: { x: number; y: number }) => (
  <g><rect x={x - 21} y={y - 37} width="42" height="74" rx="6" fill="#b7e47a" opacity=".9" /><text x={x} y={y + 10} textAnchor="middle" fontSize="28" fontWeight="700" fill="#174d36" fontFamily="inherit">P</text></g>
);

/** Top-down scenes, one for each parking type. The lime bay is the free one. */
function SpaceArt({ type, covered }: { type: ParkingType; covered: boolean }) {
  const home = type === "driveway" || type === "garage";
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      {home ? (
        <>
          <rect width="400" height="240" fill="#d5e8cd" />
          <rect y="188" width="400" height="52" fill="#aeb8b1" /><path d="M0 214h400" stroke="#fff" strokeWidth="3" strokeDasharray="18 14" />
          <rect x="222" y="60" width="74" height="130" fill="#dfe4df" />
          <rect x="60" y="22" width="152" height="118" rx="4" fill="#1d2a22" opacity=".1" transform="translate(5 6)" />
          <rect x="60" y="22" width="152" height="118" rx="4" fill="#e9d9c3" /><path d="M60 81h152M60 22l38 59-38 59M212 22l-38 59 38 59" stroke="#d3bfa3" strokeWidth="2.5" fill="none" />
          {type === "garage" ? <><rect x="216" y="22" width="86" height="82" rx="4" fill="#c9d3cc" /><path d="M222 36h74M222 50h74M222 64h74M222 78h74M222 92h74" stroke="#b4c0b8" strokeWidth="2.5" /><Free x={259} y={146} /></> : <Free x={259} y={126} />}
          <Tree x={346} y={62} r={26} /><Tree x={360} y={134} r={17} /><Tree x={26} y={160} r={16} /><Car x={96} y={216} c="#dfe6e1" r={90} />
        </>
      ) : type === "open_lot" ? (
        <>
          <rect width="400" height="240" fill="#d9e5d2" /><rect x="34" y="20" width="332" height="200" rx="10" fill="#c3cbc5" />
          <Bays from={75} n={5} y={24} h={78} /><Bays from={75} n={5} y={138} h={78} />
          <Car x={100} y={62} c="#5f8f80" /><Car x={200} y={62} c="#eef1ee" /><Free x={150} y={64} /><Car x={300} y={62} c="#c98f5a" />
          <Car x={150} y={178} c="#33473b" /><Car x={250} y={178} c="#8fa99c" />
          <Tree x={24} y={30} r={20} /><Tree x={380} y={120} r={22} /><Tree x={18} y={214} r={17} />
        </>
      ) : (
        <>
          <rect width="400" height="240" fill={type === "apartment" ? "#dbe5de" : "#d3dcd6"} />
          <rect y="104" width="400" height="38" fill="#c2ccc5" /><path d="M20 123h360" stroke="#fff" strokeWidth="3" strokeDasharray="16 14" />
          <Bays from={25} n={7} y={16} h={82} /><Bays from={25} n={7} y={148} h={82} />
          {covered && [75, 225, 375].map((x) => <g key={x}><rect x={x - 7} y="92" width="14" height="14" rx="2" fill="#7f8d85" /><rect x={x - 7} y="142" width="14" height="14" rx="2" fill="#7f8d85" /></g>)}
          <Car x={50} y={56} c="#eef1ee" /><Car x={150} y={56} c="#5f8f80" /><Free x={200} y={57} /><Car x={250} y={56} c="#33473b" /><Car x={350} y={56} c="#b9c4bd" />
          <Car x={100} y={190} c="#c98f5a" /><Car x={200} y={190} c="#8fa99c" /><Car x={300} y={190} c="#eef1ee" />
          {type === "office" && <path d="M0 0h400v9H0z" fill="#174d36" opacity=".75" />}
          {type === "commercial" && <path d="M0 0h400v9H0z" fill="#c98f5a" opacity=".85" />}
        </>
      )}
    </svg>
  );
}
