import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary';
import './index.css';

// Tras publicar una versión nueva, las pestañas ya abiertas piden archivos que ya no existen:
// se recarga una vez. Si el fallo persiste, aparece el aviso de ErrorBoundary.
window.addEventListener('vite:preloadError',()=>{
  try{
    const key='educ_recarga';
    if(Date.now()-Number(sessionStorage.getItem(key))<60_000)return;
    sessionStorage.setItem(key,String(Date.now()));
    window.location.reload();
  }catch{/* sin sessionStorage no se recarga sola */}
});

createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>);
