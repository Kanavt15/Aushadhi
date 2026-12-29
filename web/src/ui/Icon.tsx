/** Line drawings on a 24 x 24 grid. Each stands beside a word, or in a button that has a label. */
const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  mic: 'M12 4a2.6 2.6 0 0 0-2.6 2.6v4.8a2.6 2.6 0 0 0 5.2 0V6.6A2.6 2.6 0 0 0 12 4zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5M9 20.5h6',
  camera: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 10a3.200 3.200 0 1 0 .01 0',
  leaf: 'M5 19C4 10 9 4.5 20 4c.5 10-5 16-13 14M5 20.5C7 15 10.500 11.500 15 9',
  walk: 'M13 4.600a1.300 1.300 0 1 0 .01 0M12.600 8.500l-2.300 5 3 2.500 .7 4.500M10.300 13.500L8.500 20.500M12.600 8.500L9 10.500l-1 3M12.600 8.500l2 3 2.900 .8',
  map: 'M4 6.500l5-2 6 2 5-2v13l-5 2-6-2-5 2zM9 4.500v13M15 6.500v13',
  sun: 'M12 8a4 4 0 1 0 .01 0M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.500 1.500M16.900 16.900l1.500 1.500M18.400 5.600l-1.500 1.500M7.100 16.900l-1.500 1.500',
  keep: 'M7 4h10v16l-5-4-5 4z',
  sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.700 7.700 0 0 1 0 11',
  tour: 'M7 21V4M7 5h9l3 3-3 3H7M4.500 21h5',
  back: 'M15 5l-7 7 7 7',
} as const

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
