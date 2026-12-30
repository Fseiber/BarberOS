/** Marca decorativa original; el enlace contenedor aporta el nombre accesible. */
export function Brand() {
  return <span className="brand-lockup">
    <svg className="brand-mark" viewBox="0 0 40 56" fill="none" aria-hidden="true">
      <path d="m7 12-3-8 10 5 6-8 6 8 10-5-3 8Z" fill="#C6A46A" />
      <rect x="9" y="17" width="22" height="30" rx="5" fill="#F8F8F8" />
      <path d="m9 26 22-8v7L9 33Zm0 15 22-8v7L12 47H9Z" fill="#C91D25" />
      <path d="m9 34 22-8v6L9 40Z" fill="#245591" />
      <path d="M7 16h26M7 49h26M11 54h18" stroke="#C6A46A" strokeWidth="2" strokeLinecap="round" />
    </svg><span>Barber<strong>OS</strong></span>
  </span>;
}
