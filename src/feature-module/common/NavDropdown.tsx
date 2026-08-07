import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import "../../style/stylesheet/navDropdown.css";

/**
 * Menu déroulant de la barre de navigation, piloté par React.
 *
 * Pourquoi ne pas utiliser `data-bs-toggle="dropdown"` : le JS de Bootstrap
 * mémorise le `<ul>` du menu au moment où il instancie le bouton, et garde cette
 * instance en cache sur l'élément bouton. Dans l'en-tête, React conserve le
 * bouton mais remplace le `<ul>` quand `isAuthenticated` change (déconnexion,
 * expiration du jeton). L'instance Bootstrap continue alors de poser la classe
 * `show` sur un noeud détaché du DOM : le menu ne s'ouvre plus jusqu'au
 * rechargement de la page. Ici l'ouverture est un état React, donc toujours
 * cohérente avec ce qui est réellement rendu.
 */

/** Ferme les autres menus ouverts : un seul menu visible à la fois. */
const OPEN_EVENT = "cardnd:navdd-open";

type NavDropdownProps = {
  /** Contenu du bouton (icône ou libellé). */
  toggle: React.ReactNode;
  /** Libellé accessible du bouton. */
  label: string;
  /** Classes ajoutées au `<li>` racine. */
  className?: string;
  /** Classes ajoutées au bouton. */
  toggleClassName?: string;
  /** Classes ajoutées au `<ul>` du menu. */
  menuClassName?: string;
  style?: React.CSSProperties;
  menuStyle?: React.CSSProperties;
  children: React.ReactNode;
};

const NavDropdown: React.FC<NavDropdownProps> = ({
  toggle,
  label,
  className = "",
  toggleClassName = "",
  menuClassName = "",
  style,
  menuStyle,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLLIElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const instanceId = useId();
  const menuId = `navdd-menu-${instanceId}`;
  const { pathname } = useLocation();

  const close = useCallback(() => setIsOpen(false), []);

  const onToggleClick = useCallback(() => {
    setIsOpen((open) => {
      if (!open) {
        window.dispatchEvent(
          new CustomEvent(OPEN_EVENT, { detail: instanceId })
        );
      }
      return !open;
    });
  }, [instanceId]);

  // Un autre menu s'ouvre → on ferme celui-ci.
  useEffect(() => {
    const onOtherOpen = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== instanceId) close();
    };
    window.addEventListener(OPEN_EVENT, onOtherOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOtherOpen);
  }, [instanceId, close]);

  // Clic en dehors + touche Échap.
  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (target && rootRef.current && !rootRef.current.contains(target)) {
        close();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, close]);

  // Changement de page (lien du menu, déconnexion redirigée…) → on ferme.
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  /* Un clic sur une entrée du menu le referme. On écoute au niveau du `<ul>`
     plutôt que sur chaque entrée : les appelants gardent un JSX simple, et un
     élément qui doit rester ouvert n'a qu'à ne pas porter `.dropdown-item`. */
  const onMenuClick = (e: React.MouseEvent<HTMLUListElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest(".dropdown-item")) close();
  };

  return (
    <li ref={rootRef} className={`dropdown navdd ${className}`} style={style}>
      <button
        ref={buttonRef}
        type="button"
        className={`dropdown-toggle navdd-toggle ${toggleClassName}`}
        onClick={onToggleClick}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-label={label}
      >
        {toggle}
      </button>

      <ul
        id={menuId}
        role="menu"
        aria-label={label}
        onClick={onMenuClick}
        className={`dropdown-menu dropdown-menu-end mt-2 shadow-sm navdd-menu ${menuClassName} ${
          isOpen ? "show" : ""
        }`}
        style={menuStyle}
      >
        {children}
      </ul>
    </li>
  );
};

export default NavDropdown;
