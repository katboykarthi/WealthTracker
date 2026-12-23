import { useMemo, useEffect, useCallback } from "react";
import { NAV_ITEMS } from "../constants/navigation";

export function useNavigationModel({
  activeNav,
  setActiveNav,
  sidebarSearch,
  sectionSelection,
  setSectionSelection,
}) {
  const navSections = useMemo(() => NAV_ITEMS, []);
  const activeSectionData = useMemo(
    () => navSections.find((section) => section.items.some((item) => item.id === activeNav)) || null,
    [navSections, activeNav]
  );

  const activeSection = activeSectionData?.section || null;
  const activeSectionItems = activeSectionData?.items || [];
  const validNavIds = useMemo(() => navSections.flatMap((section) => section.items.map((item) => item.id)), [navSections]);
  const normalizedNavSearch = sidebarSearch.trim().toLowerCase();
  const visibleSections = navSections.filter((section) => {
    if (!normalizedNavSearch) return true;
    return (
      section.section.toLowerCase().includes(normalizedNavSearch) ||
      section.items.some(
        (item) =>
          item.label.toLowerCase().includes(normalizedNavSearch) ||
          item.id.toLowerCase().includes(normalizedNavSearch)
      )
    );
  });

  const mobileNavItems = useMemo(
    () =>
      navSections.map((section) => ({
        section: section.section,
        label: section.section,
        iconKey: section.section.toLowerCase(),
      })),
    [navSections]
  );

  const activeMobileSection = activeSection || mobileNavItems[0]?.section || null;
  const getSectionTargetNav = useCallback(
    (section) => {
      if (!section?.items?.length) return null;
      const rememberedNav = sectionSelection[section.section];
      if (rememberedNav && section.items.some((item) => item.id === rememberedNav)) {
        return rememberedNav;
      }
      return section.items[0]?.id || null;
    },
    [sectionSelection]
  );

  const navigateToSection = useCallback(
    (section) => {
      const nextNav = getSectionTargetNav(section);
      if (!nextNav) return;
      setActiveNav(nextNav);
    },
    [getSectionTargetNav, setActiveNav]
  );

  useEffect(() => {
    if (!activeSection) return;
    setSectionSelection((prev) => {
      if (prev[activeSection] === activeNav) return prev;
      return { ...prev, [activeSection]: activeNav };
    });
  }, [activeSection, activeNav, setSectionSelection]);

  useEffect(() => {
    if (validNavIds.length === 0) return;
    if (!validNavIds.includes(activeNav)) {
      setActiveNav(validNavIds[0]);
    }
  }, [activeNav, validNavIds, setActiveNav]);

  return {
    navSections,
    activeSection,
    activeSectionItems,
    visibleSections,
    mobileNavItems,
    activeMobileSection,
    navigateToSection,
  };
}
