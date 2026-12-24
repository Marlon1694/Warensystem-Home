import { useState } from 'react';
import { IconPot } from './Icons';

export function RecipeImage({ id, has, large = false }: { id: string; has: boolean; large?: boolean }) {
  const [broken, setBroken] = useState(false);
  const className = large ? 'recipe-image recipe-image--large' : 'recipe-image';

  return has && !broken
    ? <img className={className} src={`/api/mealie/images/${id}`} alt="" loading="lazy" onError={() => setBroken(true)} />
    : <span className={className}><IconPot size={large ? 44 : 24} /></span>;
}
