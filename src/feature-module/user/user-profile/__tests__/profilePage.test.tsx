import React from "react";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Profile from "../profile";
import axiosInstance from "../../../../core/services/axiosInstance";

/* Le héros et le pied de page tirent tout le layout storefront (Bootstrap, menus,
   Socket.IO) : hors sujet ici, on les remplace par des marqueurs. */
jest.mock("../../../common/header2", () => () => <div data-testid="header" />);
jest.mock("../../../common/footer", () => () => <div data-testid="footer" />);
jest.mock("../EditProfileModal", () => (props: any) =>
  props.isOpen ? <div data-testid="edit-modal" /> : null
);

jest.mock("../../../../core/services/axiosInstance", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), defaults: { baseURL: "http://api.test" } },
}));

const mockUpdateClient = jest.fn();
const mockRefresh = jest.fn();
let mockClient: any;

jest.mock("../../../../core/context/AuthContext", () => ({
  useAuth: () => ({
    isAuthenticated: true,
    client: mockClient,
    updateClient: mockUpdateClient,
    refreshClientData: mockRefresh,
  }),
}));

jest.mock("../../../../core/context/LanguageContext", () => ({
  useLanguage: () => ({
    translations: {
      Profile: {
        quick: { title: "Accès rapide", browse: "Explorer les voitures", host: "Annoncer votre voiture", dashboard: "Tableau de bord" },
        trips: {
          title: "Mes voyages", vehicle: "Véhicule", city: "Ville", dates: "Dates", status: "Statut",
          emptyTitle: "Aucun voyage pour l'instant",
          statuses: { confirmed: "Confirmé", completed: "Terminé", pending: "En attente" },
        },
        favorites: { title: "Mes favoris", emptyTitle: "Aucun favori", perDay: "jour" },
        languages: {
          title: "Langues parlées", add: "Ajouter la langue", placeholder: "Ajouter une langue…",
          empty: "Aucune langue renseignée pour le moment.", remove: "Retirer",
          duplicate: "Cette langue est déjà dans la liste.",
          levels: { natif: "Natif", courant: "Courant", intermediaire: "Intermédiaire", debutant: "Débutant" },
        },
        completion: { title: "Profil complété", photo: "Photo", phone: "Téléphone", bio: "Présentation", languages: "Langues", birthDate: "Date de naissance", email: "E-mail renseigné", emailConfirmed: "E-mail confirmé" },
        dashboard: "Tableau de bord",
        joinUs: "Devenir partenaire",
        editButton: "Modifier le profil",
        faqs: [],
      },
    },
  }),
}));

const BASE_CLIENT = {
  clientId: "c1",
  _id: "c1",
  clientname: "Ali Abdou",
  email: "ali@example.com",
  createdAt: "2026-06-01T00:00:00.000Z",
  profilePicture: "profile-1.jpg",
  phoneNumber: "+212612345678",
  bio: "Passionné d'automobile.",
  languages: [{ name: "Français", level: "natif" }],
  authProvider: "local",
  partnerStatus: "none",
};

const TRIPS = [
  {
    _id: "r1",
    supplyType: "car",
    car: { _id: "v1", name: "Hyundai Tucson", city: "Agadir", images: ["/uploads/cars/a.jpg"] },
    startDate: "2026-04-20T00:00:00.000Z",
    returnDate: "2026-04-24T00:00:00.000Z",
    status: "confirmed",
  },
  {
    _id: "r2",
    supplyType: "activity",
    activity: { _id: "a1", title: "Quad à Merzouga" },
    startDate: "2026-05-01T00:00:00.000Z",
    returnDate: "2026-05-01T00:00:00.000Z",
    status: "completed",
  },
];

const FAVORITES = [
  { _id: "v9", name: "Mercedes Classe A", city: "Casablanca", pricePerDay: 450, images: ["/uploads/cars/m.jpg"] },
];

/** Réponses par défaut des quatre appels de la page. */
const mockApi = (overrides: Record<string, any> = {}) => {
  (axiosInstance.get as jest.Mock).mockImplementation((url: string) => {
    if (url.includes("/stats/client/dashboard")) {
      return Promise.resolve(
        overrides.dashboard ?? {
          data: { summary: { totalReservations: 15, totalReviews: 2, overallRating: 4.9 } },
        }
      );
    }
    if (url.includes("/stats/client/reservations")) {
      return Promise.resolve(overrides.trips ?? { data: { data: TRIPS } });
    }
    if (url.includes("/partner/status")) {
      return Promise.resolve(overrides.partner ?? { data: { partnerStatus: "none" } });
    }
    if (url.includes("/api/wishlist")) {
      return Promise.resolve(overrides.wishlist ?? { data: FAVORITES });
    }
    return Promise.resolve({ data: {} });
  });
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <Profile />
    </MemoryRouter>
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockClient = { ...BASE_CLIENT };
  mockApi();
});

describe("identité du membre", () => {
  it("affiche le nom, la bio et les trois compteurs", async () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "Ali Abdou" })).toBeInTheDocument();
    expect(
      screen.getByText("Passionné d'automobile.", { selector: ".cd-hero__bio" })
    ).toBeInTheDocument();

    await waitFor(() =>
      expect(document.querySelectorAll(".cd-hero__statNum")[0]).toHaveTextContent("15")
    );
    const stats = document.querySelectorAll(".cd-hero__statNum");
    expect(stats[1]).toHaveTextContent("2"); // avis
    expect(stats[2]).toHaveTextContent(/\d+/); // mois sur Cardnd
  });

  it("retombe sur l'initiale quand la photo ne se charge pas", async () => {
    renderPage();

    const img = await screen.findByAltText("Ali Abdou");
    fireEvent.error(img);

    await waitFor(() => expect(screen.queryByAltText("Ali Abdou")).not.toBeInTheDocument());
    expect(document.querySelector(".cd-hero__fallback")).toHaveTextContent("A");
  });

  it("resynchronise le profil sur /me à l'arrivée", () => {
    renderPage();
    expect(mockRefresh).toHaveBeenCalled();
  });
});

describe("bouton tableau de bord vs devenir partenaire", () => {
  /**
   * Règle produit : le tableau de bord n'appartient qu'aux clients dont la demande
   * d'agence est approuvée. Tous les autres voient l'invitation à nous rejoindre.
   */
  it("un client ordinaire voit « Devenir partenaire », jamais le tableau de bord", async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: /Devenir partenaire/ }).length).toBeGreaterThan(0)
    );
    expect(screen.queryByRole("link", { name: /Tableau de bord/ })).not.toBeInTheDocument();
  });

  it("un admin d'agence approuvé voit le tableau de bord vers l'URL fournie", async () => {
    mockApi({
      partner: {
        data: { partnerStatus: "approved", dashboardUrl: "https://dash.cardnd.com/sessions/signin" },
      },
    });

    renderPage();

    const links = await screen.findAllByRole("link", { name: /Tableau de bord/ });
    expect(links[0]).toHaveAttribute("href", "https://dash.cardnd.com/sessions/signin");
    expect(screen.queryByRole("link", { name: /Devenir partenaire/ })).not.toBeInTheDocument();
  });

  it("un statut « approved » sans URL ne produit pas de lien mort", async () => {
    mockApi({ partner: { data: { partnerStatus: "approved", dashboardUrl: null } } });

    renderPage();

    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: /Devenir partenaire/ }).length).toBeGreaterThan(0)
    );
  });
});

describe("mes voyages", () => {
  it("liste les véhicules et exclut les activités tant que le drapeau est baissé", async () => {
    renderPage();

    expect(await screen.findByText("Hyundai Tucson")).toBeInTheDocument();
    expect(screen.getByText("Agadir")).toBeInTheDocument();
    expect(screen.getByText("Confirmé")).toBeInTheDocument();
    // REACT_APP_ACTIVITIES_ENABLED n'est pas défini dans les tests → vertical masquée.
    expect(screen.queryByText("Quad à Merzouga")).not.toBeInTheDocument();
  });

  it("construit l'URL de la vignette véhicule sur l'API", async () => {
    renderPage();

    const thumb = (await screen.findByText("Hyundai Tucson"))
      .closest(".cd-trips__vehicle")
      ?.querySelector("img");
    expect(thumb).toHaveAttribute("src", "http://api.test/api/uploads/cars/a.jpg");
  });

  it("affiche un état vide exploitable quand il n'y a aucune réservation", async () => {
    mockApi({ trips: { data: { data: [] } } });

    renderPage();

    expect(await screen.findByText("Aucun voyage pour l'instant")).toBeInTheDocument();
  });

  it("survit à un échec de l'API sans casser la page", async () => {
    (axiosInstance.get as jest.Mock).mockRejectedValue(new Error("boom"));

    renderPage();

    await waitFor(() => expect(screen.getByText("Aucun voyage pour l'instant")).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "Ali Abdou" })).toBeInTheDocument();
  });
});

describe("favoris", () => {
  it("affiche les véhicules enregistrés avec leur prix", async () => {
    renderPage();

    expect(await screen.findByText("Mercedes Classe A")).toBeInTheDocument();
    expect(screen.getByText("450 MAD")).toBeInTheDocument();
  });

  it("pointe vers la fiche véhicule par paramètre de chemin", async () => {
    renderPage();

    const card = (await screen.findByText("Mercedes Classe A")).closest("a");
    expect(card).toHaveAttribute("href", "/listings/listing-details/v9");
  });
});

describe("langues parlées", () => {
  it("ajoute une langue et fusionne la réponse dans la session", async () => {
    (axiosInstance.post as jest.Mock).mockResolvedValue({
      data: { client: { ...BASE_CLIENT, languages: [{ name: "Français", level: "natif" }, { name: "English", level: "courant" }] } },
    });

    renderPage();

    fireEvent.change(screen.getByPlaceholderText("Ajouter une langue…"), {
      target: { value: "English" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Ajouter la langue/ }));

    await waitFor(() =>
      expect(axiosInstance.post).toHaveBeenCalledWith("/api/client/auth/profile/update", {
        languages: [
          { name: "Français", level: "natif" },
          { name: "English", level: "courant" },
        ],
      })
    );
    await waitFor(() => expect(mockUpdateClient).toHaveBeenCalled());
  });

  it("refuse un doublon sans appeler l'API", async () => {
    renderPage();

    fireEvent.change(screen.getByPlaceholderText("Ajouter une langue…"), {
      target: { value: "français" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Ajouter la langue/ }));

    expect(await screen.findByText("Cette langue est déjà dans la liste.")).toBeInTheDocument();
    expect(axiosInstance.post).not.toHaveBeenCalled();
  });

  it("retire une langue", async () => {
    (axiosInstance.post as jest.Mock).mockResolvedValue({
      data: { client: { ...BASE_CLIENT, languages: [] } },
    });

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Retirer Français/ }));

    await waitFor(() =>
      expect(axiosInstance.post).toHaveBeenCalledWith("/api/client/auth/profile/update", {
        languages: [],
      })
    );
  });
});

describe("complétion du profil", () => {
  /**
   * Rien n'est réellement vérifié en base : le bandeau ne doit annoncer que ce qui est
   * vrai. Une adresse locale est « renseignée », une adresse Google est « confirmée ».
   */
  it("n'annonce pas un e-mail confirmé pour un compte local", async () => {
    renderPage();

    const strip = document.querySelector(".cd-completion") as HTMLElement;
    expect(within(strip).getByText("E-mail renseigné")).toBeInTheDocument();
    expect(within(strip).queryByText("E-mail confirmé")).not.toBeInTheDocument();
  });

  it("annonce un e-mail confirmé pour un compte Google", async () => {
    mockClient = { ...BASE_CLIENT, authProvider: "google" };

    renderPage();

    const strip = document.querySelector(".cd-completion") as HTMLElement;
    expect(within(strip).getByText("E-mail confirmé")).toBeInTheDocument();
  });

  it("un élément manquant ouvre la modale d'édition", async () => {
    mockClient = { ...BASE_CLIENT, phoneNumber: undefined };

    renderPage();

    const strip = document.querySelector(".cd-completion") as HTMLElement;
    fireEvent.click(within(strip).getByRole("button", { name: /Téléphone/ }));

    expect(await screen.findByTestId("edit-modal")).toBeInTheDocument();
  });
});
