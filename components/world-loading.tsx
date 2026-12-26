/** Shown for the moment it takes to fetch the code of another world. */
export function WorldLoading() {
  return (
    <div className="fixed inset-0 z-[36] bg-black flex items-center justify-center font-mono text-sm text-[#00FF41]" role="status">
      <span className="animate-pulse">Leaving Earth...</span>
    </div>
  );
}
