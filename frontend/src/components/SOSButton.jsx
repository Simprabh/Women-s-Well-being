
import React, { useState } from "react";

function SOSButton() {
  const [showConfirm, setShowConfirm] = useState(false);
  const [alertSent, setAlertSent] = useState(false);

  const handleConfirm = () => {
    setAlertSent(true);
  };

  const closeModal = () => {
    setShowConfirm(false);
    setAlertSent(false);
  };

  return (
    <div className="my-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-center shadow-sm">

      <div className="mb-3 text-3xl">🆘</div>

      <h2 className="mb-2 text-2xl font-bold text-red-800">
        Emergency Assistance
      </h2>

      <p className="mx-auto mb-6 max-w-md text-sm text-gray-700">
        Need help? Use this button to demonstrate the
        HerShield AI emergency alert feature.
      </p>

      <button
        onClick={() => setShowConfirm(true)}
        className="rounded-full border-4 border-red-200 bg-red-600 px-12 py-6 text-2xl font-extrabold text-white shadow-lg transition duration-200 hover:scale-105 hover:bg-red-700 focus:outline-none focus:ring-4 focus:ring-red-300"
      >
        SOS
      </button>

      <p className="mt-4 text-xs font-medium text-red-700">
        DEMONSTRATION ONLY — No real calls, messages,
        contact notifications or location sharing.
      </p>

      {showConfirm && (
        <div className="mx-auto mt-6 max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-md">

          {!alertSent ? (
            <>
              <h3 className="mb-3 text-xl font-bold text-gray-900">
                Confirm Demo Alert?
              </h3>

              <p className="mb-5 text-sm text-gray-600">
                You are about to activate a simulated SOS alert.
                This is only a demonstration. No emergency
                services or trusted contacts will be contacted.
              </p>

              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={handleConfirm}
                  className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700"
                >
                  Confirm Demo
                </button>

                <button
                  onClick={closeModal}
                  className="rounded-lg bg-gray-200 px-5 py-3 font-semibold text-gray-800 hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mb-3 text-4xl">✓</div>

              <h3 className="mb-3 text-xl font-bold text-green-700">
                Demo Alert Activated!
              </h3>

              <p className="mb-5 text-sm text-gray-600">
                Your simulated SOS demonstration was successful.
                No real emergency notification was sent.
              </p>

              <button
                onClick={closeModal}
                className="rounded-lg bg-gray-800 px-6 py-3 font-semibold text-white hover:bg-gray-900"
              >
                Close
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default SOSButton;
