import { useId } from 'react';

/** Side view of a jet, nose to the right. */
export function Aircraft({ className = '' }: { className?: string }) {
  const body = useId();
  return (
    <svg viewBox="0 0 660 230" className={className} aria-hidden="true">
      <defs>
        <clipPath id={body}>
          <path d="M34 104C62 88 116 78 178 76H512C572 76 618 92 634 112C640 120 634 128 620 132C584 142 536 146 490 146H186C124 144 70 128 34 110Z" />
        </clipPath>
      </defs>
      {/* far wing and tail plane */}
      <path d="M352 82L286 22H312L432 80Z" fill="#b9cfca" />
      {/* tail fin */}
      <path d="M50 98L14 16C13 12 16 10 20 10H62C70 10 76 13 81 19L140 82Z" fill="#0e6360" />
      <path d="M30 52L21 31H66C73 31 78 34 82 39L95 54H40C35 54 32 55 30 52Z" fill="#ffb61c" />
      {/* body */}
      <path d="M34 104C62 88 116 78 178 76H512C572 76 618 92 634 112C640 120 634 128 620 132C584 142 536 146 490 146H186C124 144 70 128 34 110Z" fill="#fffdf7" />
      <g clipPath={`url(#${body})`}>
        <path d="M0 124C180 136 460 138 660 118V160H0Z" fill="#d3e2de" />
        <path d="M0 118C180 128 460 130 660 112V118C460 137 180 135 0 125Z" fill="#d2401d" />
        {Array.from({ length: 25 }, (_, i) => <rect key={i} x={166 + i * 14.6} y="93" width="7" height="10" rx="3" fill="#0b4f4d" />)}
        <rect x="146" y="88" width="13" height="28" rx="3" fill="none" stroke="#a3bdb9" strokeWidth="2" />
        <rect x="534" y="88" width="13" height="28" rx="3" fill="none" stroke="#a3bdb9" strokeWidth="2" />
        <path d="M576 90C592 93 604 98 612 104L588 107C582 107 578 104 577 100Z" fill="#082f2f" />
      </g>
      {/* near tail plane */}
      <path d="M62 112L10 94C6 93 3 95 5 99L44 126C48 128 54 129 60 128L112 122Z" fill="#8fb3ad" />
      {/* engine */}
      <path d="M352 148H412C424 148 430 156 430 165C430 174 424 182 412 182H362C348 182 342 174 342 165C342 156 344 148 352 148Z" fill="#f1f6f5" />
      <path d="M342 166H430C430 175 424 182 412 182H362C348 182 342 175 342 166Z" fill="#b9cfca" />
      <path d="M412 148C424 148 430 156 430 165C430 174 424 182 412 182C406 176 404 154 412 148Z" fill="#0b4f4d" />
      {/* near wing */}
      <path d="M330 122L196 214C192 217 194 221 199 221H226C232 221 237 219 242 216L452 130Z" fill="#e8f0ee" />
      <path d="M452 130L242 216C237 219 232 221 226 221H199L440 126Z" fill="#8fb3ad" />
      <path d="M196 214L184 196C182 193 185 191 189 192L222 200Z" fill="#d2401d" />
    </svg>
  );
}
