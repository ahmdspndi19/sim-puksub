export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-4">
      <span className="sr-only">Memuat data...</span>
      <div className="h-8 w-56 rounded-lg bg-[#dfe5dc]" />
      <div className="h-28 rounded-xl bg-[#e8ede5]" />
      <div className="h-64 rounded-xl bg-[#e8ede5]" />
    </div>
  );
}
