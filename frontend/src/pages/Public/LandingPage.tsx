import { useEffect } from 'react';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { HeroSection } from '../../components/landing/HeroSection';
import { FeaturesSection } from '../../components/landing/FeaturesSection';
import { PortalsAndRolesSection } from '../../components/landing/PortalsAndRolesSection';
import { TechStackSection } from '../../components/landing/TechStackSection';
import { DemoCtaSection } from '../../components/landing/DemoCtaSection';
import { LandingFooter } from '../../components/landing/LandingFooter';

const LandingPage = () => {
  useEffect(() => {
    document.title = 'LokaKavling — Sistem Manajemen Properti, Kavling & Konstruksi';
  }, []);

  return (
    <div className="min-h-dvh bg-white text-slate-900 selection:bg-slate-900 selection:text-white">
      <LandingNavbar />
      <main>
        <HeroSection />
        <FeaturesSection />
        <PortalsAndRolesSection />
        <TechStackSection />
        <DemoCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
