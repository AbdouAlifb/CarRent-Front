import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom'; // or useNavigate if using react-router-dom v6
import { Calendar } from 'primereact/calendar';
import { toast } from 'react-toastify';
// import './style.css';
interface SearchSectionProps {
  toggleSearchVisibility: () => void;
}

const SearchSection: React.FC<SearchSectionProps> = ({ toggleSearchVisibility }) => {
  const [city, setCity] = useState('');
  const [date1, setDate1] = useState(null);
  const [date2, setDate2] = useState(null);
  const navigate = useNavigate(); // useNavigate() if using react-router-dom v6

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!city) {
      toast('Please select a city.');
      return;
    }

    const queryParams = new URLSearchParams();
    queryParams.append('city', city);

    if (date1) {
      queryParams.append('startDate', formatDateForAPI(date1));
    }
    if (date2) {
      queryParams.append('returnDate', formatDateForAPI(date2));
    }

    // Use navigate with the full URL string
    navigate(`/listings/listing-grid?${queryParams.toString()}`);
  };

  // Function to format date as YYYY-MM-DD
  const formatDateForAPI = (date) => {
    return date.toISOString().split('T')[0];
  };

  return (
    <>
      <style>{`
    /* Style par défaut pour les labels */
    .input-block label {
      font-weight: bold;
      margin-bottom: 5px;
      display: block;
      text-align: left; /* Par défaut, les labels sont alignés à gauche */
    }

    /* Centrer les labels uniquement sur petits écrans */
    @media (max-width: 768px) {
      .input-block label {
        text-align: center; /* Centrage horizontal */
        display: flex;
        justify-content: center;
        align-items: center; /* Centrage vertical */
      }
    }

    /* Style par défaut pour le bouton */
    .search-button {
      background-color: #002211;
      color: white;
      border: none;
      padding: 10px 20px; /* Ajuste l'espacement interne */
      border-radius: 4px;
      cursor: pointer;
      display: block;
      margin: 10px auto 0; /* Centre horizontalement */
      width: auto; /* Prend seulement la largeur nécessaire */
      text-align: center; /* Centre le texte */
    }


    /* Centrer le bouton au milieu de l'écran sur petits écrans */
    @media (max-width: 768px) {
      .search-button {
        display: block;
        margin: 20px auto; /* Centre horizontalement */
        width: auto; /* Toujours prendre la largeur nécessaire */
        max-width: 300px; /* Limite optionnelle si besoin */
      }
 
 
}

    }
  `}</style>
      <div className="container"
       style={{ marginTop: "20px" }}
       >
         
        <div className="search-box-banner">
        <button
        onClick={toggleSearchVisibility}
        style={{
          position: "absolute",
          top: 10,
          right: 10,
          background: "transparent",
          border: "none",
          fontSize: "20px",
          cursor: "pointer",
        }}
      >
        &times; {/* X icon */}
      </button>
          <form onSubmit={handleSubmit}>
            <ul className="align-items-center">
              <li className="column-group-main">
                <div className="input-block">
                  <label>Pickup City</label>
                  <div className="group-img">
                    <select
                      className="form-control"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    >
                      <option value="" disabled>
                        Select a City
                      </option>
                      <option value="Casablanca">Casablanca</option>
                      <option value="Casablanca - Aéroport Mohammed V">Casablanca - Aéroport Mohammed V</option>
                      <option value="Rabat">Rabat</option>
                      <option value="Rabat - Aéroport">Rabat - Aéroport</option>
                      <option value="Fes">Fes</option>
                      <option value="Fes - Aéroport">Fes - Aéroport</option>
                      <option value="Marrakech">Marrakech</option>
                      <option value="Marrakech - Aéroport">Marrakech - Aéroport</option>
                      <option value="Tangier">Tangier</option>
                      <option value="Tangier - Aéroport">Tangier - Aéroport</option>
                      <option value="Agadir">Agadir</option>
                      <option value="Agadir - Aéroport">Agadir - Aéroport</option>
                      <option value="Meknes">Meknes</option>
                      <option value="Oujda">Oujda</option>
                      <option value="Oujda - Aéroport">Oujda - Aéroport</option>
                      <option value="Kenitra">Kenitra</option>
                      <option value="Tetouan">Tetouan</option>
                      <option value="Safi">Safi</option>
                      <option value="Temara">Temara</option>
                      <option value="Mohammedia">Mohammedia</option>
                      <option value="Khouribga">Khouribga</option>
                      <option value="El Jadida">El Jadida</option>
                      <option value="Nador">Nador</option>
                      <option value="Beni Mellal">Beni Mellal</option>
                      <option value="Khemisset">Khemisset</option>
                      <option value="Ksar El Kebir">Ksar El Kebir</option>
                      <option value="Larache">Larache</option>
                      <option value="Guelmim">Guelmim</option>
                      <option value="Berrechid">Berrechid</option>
                      <option value="Khenifra">Khenifra</option>
                      <option value="Berkane">Berkane</option>
                      <option value="Taourirt">Taourirt</option>
                      <option value="Sefrou">Sefrou</option>
                      <option value="Settat">Settat</option>
                      <option value="Salé">Salé</option>
                      <option value="Sidi Kacem">Sidi Kacem</option>
                      <option value="Youssoufia">Youssoufia</option>
                      <option value="Ouarzazate">Ouarzazate</option>
                      <option value="Taza">Taza</option>
                      <option value="Errachidia">Errachidia</option>
                      <option value="Oulad Teima">Oulad Teima</option>
                      <option value="Tiznit">Tiznit</option>
                      <option value="El Kelaa des Sraghna">El Kelaa des Sraghna</option>
                      <option value="Essaouira">Essaouira</option>
                      <option value="Chefchaouen">Chefchaouen</option>
                      <option value="Taroudant">Taroudant</option>
                      <option value="Oued Zem">Oued Zem</option>
                      <option value="Tifelt">Tifelt</option>
                      <option value="Ben Guerir">Ben Guerir</option>
                      <option value="Fkih Ben Salah">Fkih Ben Salah</option>
                      <option value="Sidi Slimane">Sidi Slimane</option>
                      <option value="Tarfaya">Tarfaya</option>
                      <option value="Dakhla">Dakhla</option>
                      <option value="Dakhla - Aéroport">Dakhla - Aéroport</option>
                      {/* Add other city options here */}
                    </select>
                  </div>
                </div>
              </li>
              <li className="column-group-main full width">
                <div className="input-block">
                  <label>Pickup Date</label>
                  <div className="group-img" >
                    <Calendar
                      value={date1}
                      onChange={(e) => setDate1(e.value)}
                      placeholder="Select Pickup Date"
                      style={{ width: '100%' }}
                      inputStyle={{ width: '100%' }}
                      minDate={new Date()}
                    />
                    <span >
                      <i className="feather icon-calendar"></i>
                    </span>
                  </div>
                  
                </div>
                
              </li>

              <li className="column-group-main">
                <div className="input-block">
                  <label>Return Date</label>
                  <div className="group-img"  >
                    <Calendar
                      value={date2}
                      onChange={(e) => setDate2(e.value)}
                      placeholder="Select Return Date"
                      style={{ width: '100%' }}
                      inputStyle={{ width: '100%' }}
                      minDate={date1 || new Date()}
                    />
                    <span>
                      <i className="feather icon-calendar"></i>
                    </span>
                  </div>
                </div>
              </li>
              <li className="column-group-last">
                <div className="input-block">
                  <button className="btn search-button" type="submit">
                    <i className="fa fa-search" aria-hidden="true" /> Search
                  </button>
                </div>
              </li>
            </ul>
          </form>
        </div>
      </div>
    </>

  );
};

export default SearchSection;
