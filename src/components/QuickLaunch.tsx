import { QuickLinkConfig } from '../config/schema';
import { AIBrandIcon } from './BrandIcons';

interface QuickLaunchProps {
  links: QuickLinkConfig[];
  openInNewTab: boolean;
}

export function QuickLaunch({ links, openInNewTab }: QuickLaunchProps) {
  const enabledLinks = links.filter((l) => l.enabled);
  if (enabledLinks.length === 0) return null;

  return (
    <section aria-label="AI Quick Launch" className="ag-block-tinted px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-center gap-7 sm:gap-10">
        {enabledLinks.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target={openInNewTab ? '_blank' : '_self'}
            rel={openInNewTab ? 'noopener noreferrer' : undefined}
            title={item.url}
            className="group flex flex-col items-center gap-1.5 focus:outline-none"
          >
            <div className="ag-square-card w-[58px] h-[58px] rounded-[16px] flex items-center justify-center">
              <AIBrandIcon
                id={item.id}
                name={item.name}
                url={item.url}
                accent={item.accent}
              />
            </div>
            <span className="text-[12px] font-medium text-slate-600 group-hover:text-[#121317] transition-colors">
              {item.name}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
