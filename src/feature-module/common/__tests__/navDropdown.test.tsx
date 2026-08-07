import React, { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NavDropdown from "../NavDropdown";

const renderDD = (ui: React.ReactElement) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

describe("NavDropdown", () => {
  it("s'ouvre et se ferme au clic sur le bouton", () => {
    renderDD(
      <ul>
        <NavDropdown label="Menu" toggle={<i className="fas fa-bars" />}>
          <li>
            <button className="dropdown-item">Se déconnecter</button>
          </li>
        </NavDropdown>
      </ul>
    );

    const toggle = screen.getByRole("button", { name: "Menu" });
    const menu = screen.getByRole("menu", { hidden: true });

    expect(menu).not.toHaveClass("show");
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);
    expect(menu).toHaveClass("show");
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(menu).not.toHaveClass("show");
  });

  it("se ferme au clic sur une entrée, en dehors, et avec Échap", () => {
    renderDD(
      <div>
        <span data-testid="outside">ailleurs</span>
        <ul>
          <NavDropdown label="Menu" toggle={<i className="fas fa-bars" />}>
            <li>
              <button className="dropdown-item">Se déconnecter</button>
            </li>
          </NavDropdown>
        </ul>
      </div>
    );

    const toggle = screen.getByRole("button", { name: "Menu" });
    const menu = screen.getByRole("menu", { hidden: true });

    fireEvent.click(toggle);
    fireEvent.click(screen.getByText("Se déconnecter"));
    expect(menu).not.toHaveClass("show");

    fireEvent.click(toggle);
    fireEvent.mouseDown(screen.getByTestId("outside"));
    expect(menu).not.toHaveClass("show");

    fireEvent.click(toggle);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu).not.toHaveClass("show");
  });

  /* Le bug d'origine : avec `data-bs-toggle="dropdown"`, Bootstrap gardait en
     cache le `<ul>` vu à la première instanciation. Après une déconnexion React
     remplaçait le contenu du menu tout en réutilisant le bouton, et Bootstrap
     continuait d'ouvrir un noeud détaché — plus rien ne s'ouvrait jusqu'au
     rechargement de la page. */
  it("reste ouvrable après un changement du contenu du menu (déconnexion)", () => {
    const Harness = () => {
      const [isAuthenticated, setIsAuthenticated] = useState(true);
      return (
        <ul>
          <NavDropdown label="Menu" toggle={<i className="fas fa-bars" />}>
            {isAuthenticated ? (
              <li>
                <button
                  className="dropdown-item"
                  onClick={() => setIsAuthenticated(false)}
                >
                  Se déconnecter
                </button>
              </li>
            ) : (
              <li>
                <button className="dropdown-item">Se connecter</button>
              </li>
            )}
          </NavDropdown>
        </ul>
      );
    };

    renderDD(<Harness />);

    const toggle = screen.getByRole("button", { name: "Menu" });
    const menu = screen.getByRole("menu", { hidden: true });

    fireEvent.click(toggle);
    fireEvent.click(screen.getByText("Se déconnecter"));
    expect(menu).not.toHaveClass("show");

    // Le même bouton doit rouvrir le menu, désormais en version déconnectée.
    fireEvent.click(toggle);
    expect(menu).toHaveClass("show");
    expect(screen.getByText("Se connecter")).toBeInTheDocument();
  });

  it("n'ouvre qu'un seul menu à la fois", () => {
    renderDD(
      <ul>
        <NavDropdown label="Langue" toggle={<i className="fas fa-globe" />}>
          <li>
            <button className="dropdown-item">Français</button>
          </li>
        </NavDropdown>
        <NavDropdown label="Menu" toggle={<i className="fas fa-bars" />}>
          <li>
            <button className="dropdown-item">Se connecter</button>
          </li>
        </NavDropdown>
      </ul>
    );

    const langToggle = screen.getByRole("button", { name: "Langue" });
    const menuToggle = screen.getByRole("button", { name: "Menu" });
    const langMenu = screen.getByRole("menu", { name: "Langue", hidden: true });
    const burgerMenu = screen.getByRole("menu", { name: "Menu", hidden: true });

    fireEvent.click(langToggle);
    expect(langMenu).toHaveClass("show");

    fireEvent.click(menuToggle);
    expect(burgerMenu).toHaveClass("show");
    expect(langMenu).not.toHaveClass("show");
  });
});
