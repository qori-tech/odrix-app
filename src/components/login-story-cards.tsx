import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import './login-story-cards.css';

const STORIES = [
  {
    label: 'El reto', icon: 'layers-outline',
    title: '¿Tu negocio depende demasiado de ti?',
    subtitle: 'No puedes estar pendiente de todo, todo el tiempo.',
    description: 'Clientes por atender, tareas pendientes, citas y operaciones que gestionar. Sabemos lo difícil que es mantener todo organizado cuando tienes que hacerlo por tu cuenta. Es momento de simplificar tu día.',
    cta: 'Recupera el control de tu negocio.',
  },
  {
    label: 'La solución', icon: 'sparkles-outline',
    title: 'Deja de perder tiempo en tareas repetitivas.',
    subtitle: 'Tu tiempo vale más que estar organizándolo todo.',
    description: 'Centraliza la información de tus clientes, administra tus actividades y simplifica tus procesos diarios. Dedica menos tiempo a gestionar y más a hacer crecer tu negocio.',
    cta: 'Descubre una forma más sencilla de trabajar.',
  },
  {
    label: 'La oportunidad', icon: 'trending-up-outline',
    title: 'Tu negocio puede funcionar mejor. Compruébalo.',
    subtitle: 'No te quedes con la idea, experimenta el cambio.',
    description: 'Explora herramientas diseñadas para organizar, administrar y potenciar tu negocio. Entra, recorre el dashboard y descubre cómo puedes transformar tu manera de trabajar.',
    cta: 'Explorar el dashboard',
  },
] as const;

export function LoginStoryCards({ onExplore }: { onExplore: () => void }) {
  const region = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState(0);
  const focusHeading = () => requestAnimationFrame(() => region.current?.querySelector<HTMLElement>('.login-story-card--0 h2')?.focus());
  const shift = (direction: number, focus = false) => { setSelected(current => (current + direction + STORIES.length) % STORIES.length); if (focus) focusHeading(); };
  return <section ref={region} className="login-story" data-story={selected} aria-label="Una forma más sencilla de gestionar tu negocio" aria-roledescription="carrusel"
    onKeyDown={event => {
      const inCard = event.target instanceof Element && !!event.target.closest('article');
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); shift(event.key === 'ArrowRight' ? 1 : -1, inCard); }
      if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); setSelected(event.key === 'Home' ? 0 : STORIES.length - 1); if (inCard) focusHeading(); }
    }}>
    <div className="login-story-art" aria-hidden="true"><div className="login-story-orbit" /><div className="login-story-glow" /></div>
    <div className="login-story-stack">
      {STORIES.map((story, index) => {
        const position = (index - selected + STORIES.length) % STORIES.length;
        return <article key={story.label} className={`login-story-card login-story-card--${position}`} aria-hidden={position !== 0} inert={position !== 0} aria-roledescription="diapositiva" aria-label={`${index + 1} de ${STORIES.length}: ${story.label}`}>
          <div className="login-story-card-top"><span className="login-story-symbol" aria-hidden="true"><Ionicons name={story.icon} size={22} color="#FFFFFF" /></span><span className="login-story-number">0{index + 1}<span> / 03</span></span></div>
          <div className="login-story-copy"><p className="login-story-eyebrow">{story.label}</p><h2 tabIndex={-1}>{story.title}</h2><p className="login-story-subtitle">{story.subtitle}</p><p className="login-story-description">{story.description}</p></div>
          {index < STORIES.length - 1 ? <button type="button" className="login-story-cta" onClick={() => shift(1, true)}><span>{story.cta}</span><Ionicons name="arrow-forward" size={19} color="currentColor" /></button> : <button type="button" className="login-story-cta" onClick={onExplore}><span>{story.cta}</span><Ionicons name="arrow-forward" size={19} color="currentColor" /></button>}
        </article>;
      })}
    </div>
    <div className="login-story-controls">
      <button className="login-story-arrow" type="button" aria-label="Tarjeta anterior" onClick={() => shift(-1)}><Ionicons name="arrow-back" size={18} color="currentColor" /></button>
      <div className="login-story-dots" aria-label="Elegir tarjeta">{STORIES.map((story, index) => <button key={story.label} type="button" aria-label={`Ver tarjeta ${index + 1}: ${story.label}`} aria-current={selected === index ? 'step' : undefined} onClick={() => setSelected(index)}><span /></button>)}</div>
      <button className="login-story-arrow" type="button" aria-label="Tarjeta siguiente" onClick={() => shift(1)}><Ionicons name="arrow-forward" size={18} color="currentColor" /></button>
    </div>
    <p className="login-story-status" aria-live="polite" aria-atomic="true">Tarjeta {selected + 1} de {STORIES.length}: {STORIES[selected].label}</p>
  </section>;
}
