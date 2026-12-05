import React from 'react';
import { BioGridProvider, useBioGrid } from './context/BioGridContext.tsx';
import Navbar from './components/Navbar.tsx';
import XRayPanel from './components/XRayPanel.tsx';
import SmsFallbackDrawer from './components/SmsFallbackDrawer.tsx';
import FarmerWorkspace from './components/FarmerWorkspace.tsx';
import DriverWorkspace from './components/DriverWorkspace.tsx';
import PlantWorkspace from './components/PlantWorkspace.tsx';
import PanchayatWorkspace from './components/PanchayatWorkspace.tsx';

function BioGridShell() {
  const { role, xrayMode, error, refreshAll } = useBioGrid();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F5] text-slate-900">
      <Navbar />
      <SmsFallbackDrawer />

      {error && (
        <div
          role="alert"
          className="bg-red-50 border-b border-red-200 px-6 py-3 text-xs text-red-900 flex items-center justify-between gap-4"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={refreshAll}
            className="font-bold underline hover:text-red-700"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex-1 flex">
        <main
          className={`flex-1 min-w-0 px-4 sm:px-8 pt-6 ${
            xrayMode ? 'lg:max-w-[calc(100%-390px)]' : 'max-w-[1440px] mx-auto w-full'
          }`}
        >
          {role === 'FARMER' && <FarmerWorkspace />}
          {role === 'DRIVER' && <DriverWorkspace />}
          {role === 'PLANT_MANAGER' && <PlantWorkspace />}
          {role === 'ADMIN' && <PanchayatWorkspace />}
        </main>

        {xrayMode && (
          <>
            <div className="hidden lg:block w-[390px] shrink-0">
              <XRayPanel />
            </div>
            <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/50 flex justify-end">
              <div className="w-full max-w-sm h-full">
                <XRayPanel />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BioGridProvider>
      <BioGridShell />
    </BioGridProvider>
  );
}
