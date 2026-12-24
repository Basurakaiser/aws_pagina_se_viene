const shapes = {
  heart: 'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  star: 'M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10Z',
  leaf: 'M3 21 16 8M6 18C0 6 15 7 21 2c1 10-1 20-15 16Z',
  food: 'M12 8c-10-6-12 6-5 13 2 2 3 0 5 0s3 2 5 0c7-7 5-19-5-13Zm0 0c-1-3-2-4-4-5m5 2q1-4 6-3-2 4-6 3Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
  hand: 'M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-12 5L2 13q-.5-3 2-2l3 3Z',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  ball: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M3 9c7 1 10-1 12-6m-4 19c0-7 4-10 11-11M6 4c0 5 6 14 13 15',
  feather: 'M2 22 16 8M6 18C4 5 20-3 21 5c1 4-1 7-4 9h-4l2 2q-3 3-9 2Z',
  bubble: 'M3 14a7 7 0 1 0 14 0 7 7 0 1 0-14 0m4-1 2-2m6-6a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  left: 'M20 12H4m7-7-7 7 7 7',
  swap: 'M3 7h18l-4-4M21 17H3l4 4',
  pen: 'M3 21l1-5L17 3q2-2 4 2L8 19ZM15 5l4 4',
  check: 'M4 12l5 5L20 6',
}
export default function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={shapes[name]} />
    </svg>
  )
}
