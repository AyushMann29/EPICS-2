import React from "react";
import "./App.css";

function App() {

  const handleDetect = () => {
    // Later you will connect your camera / ML model here
    alert("Object detection started");
  };

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo" aria-label="Vision Assist Logo">
          VisionAssist
        </h1>
        <p className="tagline">
          Object detection for visually impaired people
        </p>
      </header>

      <button
        className="detect-btn"
        onClick={handleDetect}
        aria-label="Start object detection"
      >
        Detect Objects
      </button>
    </div>
  );
}

export default App;
