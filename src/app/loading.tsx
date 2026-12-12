export default function Loading() {
  return (
    <div
      className="pointer-events-none fixed top-0 left-0 right-0 z-[70] h-0.5 overflow-hidden bg-stone-200/40 dark:bg-stone-800/40"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-[#c5a059] to-transparent animate-[pulse_0.9s_ease-in-out_infinite] translate-x-full" />
    </div>
  );
}
