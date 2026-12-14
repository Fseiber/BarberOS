const pasos = ["Servicios", "Barbero", "Fecha", "Horario", "Tus datos"];

export function ProgresoReserva({ actual, disponible, cambiar }: {
  actual: number; disponible: number; cambiar: (paso: number) => void;
}) {
  return (
    <nav id="reserva-progreso" aria-label="Progreso de la reserva" tabIndex={-1} className="booking-progress">
      <ol className="grid grid-cols-5 gap-1 sm:gap-3">
        {pasos.map((titulo, index) => {
          const numero = index + 1;
          return (
            <li key={titulo}>
              <button type="button" className="booking-progress-button" aria-current={actual === numero ? "step" : undefined}
                disabled={numero > disponible} onClick={() => cambiar(numero)}>
                <span className={`booking-progress-number ${numero < actual ? "booking-progress-done" : ""}`} aria-hidden="true">{numero < actual ? "✓" : numero}</span>
                <span className="text-[10px] leading-4 sm:text-xs">{titulo}</span>
                <span className="sr-only">, paso {numero} de 5</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p role="status" className="mt-5 text-xs text-muted">Paso {actual} de 5 · {pasos[actual - 1]}</p>
    </nav>
  );
}
