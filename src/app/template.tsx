// Recriado a cada navegação: dá a transição suave entre páginas.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
