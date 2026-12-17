import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { HeroSection } from '../../components/landing/HeroSection';
import { CatalogSection } from '../../components/landing/CatalogSection';
import { FeaturesSection } from '../../components/landing/FeaturesSection';
import { LifecycleSection } from '../../components/landing/LifecycleSection';
import { PortalsAndRolesSection } from '../../components/landing/PortalsAndRolesSection';
import { ArchitectureSection } from '../../components/landing/ArchitectureSection';
import { FaqSection } from '../../components/landing/FaqSection';
import { ContactSection } from '../../components/landing/ContactSection';
import { LandingFooter } from '../../components/landing/LandingFooter';

const LandingPage = () => {
  return (
    <div className="min-h-dvh bg-[#F6F4EF] text-[#16221F]">
      <LandingNavbar />
      <main>
        <HeroSection />
        <CatalogSection />
        <FeaturesSection />
        <LifecycleSection />
        <PortalsAndRolesSection />
        <ArchitectureSection />
        <FaqSection />
        <ContactSection />
      </main>
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
