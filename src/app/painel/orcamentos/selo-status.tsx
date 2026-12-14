export function SeloStatus({ status }: { status: "rascunho" | "final" }) {
  return status === "final" ? (
    <span className="inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Final</span>
  ) : (
    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Rascunho</span>
  );
}
