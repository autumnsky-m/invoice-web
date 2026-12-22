import { useId } from "react"

/** 빈 목록에서 보여 주는 견적서와 연필. 화면 읽기에는 바로 아래 제목을 사용합니다. */
export function QuoteIllustration() {
  const pencil = useId()

  return (
    <div
      aria-hidden
      className="relative isolate grid w-60 place-items-center sm:w-72"
    >
      <div className="absolute -inset-x-16 -inset-y-12 -z-10 bg-[radial-gradient(#d9dfe8_1px,transparent_1px)] [mask-image:radial-gradient(ellipse,black_15%,transparent_70%)] [background-size:14px_14px]" />
      <svg viewBox="0 0 288 190" fill="none" className="w-full">
        <defs>
          <linearGradient id={pencil}>
            <stop stopColor="#212632" />
            <stop offset=".37" stopColor="#505767" />
            <stop offset="1" stopColor="#171a22" />
          </linearGradient>
        </defs>
        <g className="drop-shadow-[0_7px_7px_rgba(28,38,60,0.08)]">
          <rect
            x="71"
            y="35"
            width="104"
            height="124"
            rx="12"
            transform="rotate(-15 123 97)"
            fill="#F1F3F7"
            stroke="#D9DEE7"
          />
          <rect
            x="113"
            y="31"
            width="105"
            height="129"
            rx="12"
            transform="rotate(13 165 95)"
            className="fill-highlight"
          />
        </g>
        <g
          transform="rotate(-4 141 91)"
          className="drop-shadow-[0_6px_7px_rgba(28,38,60,0.09)]"
        >
          <rect
            x="85"
            y="18"
            width="111"
            height="146"
            rx="12"
            fill="white"
            stroke="#D9DEE7"
          />
          <circle cx="111" cy="44" r="12" className="fill-primary" />
          <path
            d="m105 40 3 9 3-9 3 9 3-9m-13 4h14"
            stroke="white"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M155 42h24"
            stroke="#737F93"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M166 50h13M102 103h29m34 0h14m-77-11h38m19 0h20m-77-11h33m28 0h16"
            stroke="#DDE2EB"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M100 66h81m-81 51h81" stroke="#E7EBF2" />
          <rect
            x="100"
            y="132"
            width="41"
            height="6"
            rx="3"
            className="fill-highlight"
          />
          <path
            d="M149 143q19-29 13-12t6 3q-2 10 11 3"
            stroke="#465167"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
        <g
          transform="translate(183 150) rotate(36)"
          className="drop-shadow-[3px_4px_3px_rgba(19,27,47,0.22)]"
        >
          <path d="M-7-17v-67q0-6 6-6h2q6 0 6 6v67Z" fill={`url(#${pencil})`} />
          <path d="M-7-17H7L1-1Q0 1-1-1Z" fill="#DBDFE7" />
          <path d="M-2.5-5h5L1-1Q0 1-1-1Z" fill="#20232C" />
          <path d="M-7-76H7" className="stroke-highlight" strokeWidth="3" />
        </g>
      </svg>
    </div>
  )
}
