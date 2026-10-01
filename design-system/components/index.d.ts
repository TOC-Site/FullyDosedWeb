/** Fully Dosed component kit. Global: window.FullyDosed. Requires React 18. */
export interface ButtonProps { variant?: 'primary' | 'secondary' | 'ghost'; size?: 'md' | 'lg'; arrow?: boolean; external?: boolean; href?: string; onClick?: () => void; children: string; }
export declare function Button(p: ButtonProps): JSX.Element;
export interface TagProps { tone?: 'volt' | 'outline' | 'dark' | 'success' | 'danger'; dot?: boolean; children: string; }
export declare function Tag(p: TagProps): JSX.Element;
export interface DisplayHeadlineProps { lines: string[]; size?: 's' | 'm' | 'l' | 'xl'; as?: 'h1' | 'h2' | 'h3'; eyebrow?: string; slant?: boolean; /** index of the one line set on a volt fill (Night only) */ highlight?: number; }
export declare function DisplayHeadline(p: DisplayHeadlineProps): JSX.Element;
export interface NavLink { label: string; href: string; isNew?: boolean; }
export interface NavBarProps { logoSrc: string; links?: NavLink[]; solid?: boolean; cartCount?: number; /** 0..1 scroll progress */ progress?: number; onMenu?: () => void; homeHref?: string; }
export declare function NavBar(p: NavBarProps): JSX.Element;
export interface ProductCardProps { name: string; href?: string; category?: string; image?: string; imageAlt?: string; price?: string; /** hero dose from the approved label, e.g. "5 g / serving" */ dose?: string; tag?: string; tagTone?: TagProps['tone']; cta?: string; }
export declare function ProductCard(p: ProductCardProps): JSX.Element;
export interface DoseRow { ingredient: string; dose: string; note?: string; }
export interface DoseTableProps { rows: DoseRow[]; caption?: string; servingLabel?: string; }
export declare function DoseTable(p: DoseTableProps): JSX.Element;
export interface ContentPlaceholderProps { field: string; note?: string; ratio?: string; minHeight?: number; }
export declare function ContentPlaceholder(p: ContentPlaceholderProps): JSX.Element;
