import { useNavigate } from 'react-router-dom';
import { IconBack } from './Icons';

export function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" className="btn btn--ghost btn--icon" onClick={() => navigate(-1)}>
      <IconBack />
      <span className="visually-hidden">Zurück</span>
    </button>
  );
}
