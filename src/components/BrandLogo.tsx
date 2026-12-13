import logo from '../branding/logo-ulpgc-educ.jpg';

export function BrandLogo({ className }: { className?: string }) {
  return (
    <img
      src={logo}
      width={1094}
      height={213}
      className={className}
      alt="Universidad de Las Palmas de Gran Canaria. eDUC, Facultad de Ciencias de la Educación"
    />
  );
}
