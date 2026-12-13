import React from 'react';

type Props = { children: React.ReactNode; overlay?: boolean };

/** Evita la pantalla en blanco si una parte de la aplicación no se descarga o falla. */
export class ErrorBoundary extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const box = (
      <div role="alert" className="max-w-md mx-auto bg-white border border-amber-300 rounded-xl shadow-sm p-6 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-900">No se ha podido mostrar esta parte</p>
        <p className="text-xs text-slate-600">
          Puede deberse a la conexión o a una versión recién publicada. Recargue la aplicación; lo ya guardado en este
          navegador no se borra.
        </p>
        <button type="button" onClick={() => window.location.reload()} className="px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]">
          Recargar la aplicación
        </button>
      </div>
    );
    return this.props.overlay ? (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">{box}</div>
    ) : (
      box
    );
  }
}
