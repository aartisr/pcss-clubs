import React, { Suspense, lazy } from 'react';
import type { Config } from '@measured/puck';
import { GENERATED_IMAGES } from '../data/registry';
import { CREDIT_PAGE_COPY, defaultCreditAreas, type EditableCreditArea, type LegacyContributor } from '../data/credits';
import { DIRECTORY_CONTENT_DEFAULTS, emptyDirectoryClubList, type DirectoryClubList } from './directoryClubList';
import { publicRenderers } from './publicRenderers';

const DirectoryClubListField = lazy(() => import('./DirectoryClubListField').then((module) => ({ default: module.DirectoryClubListField })));

export interface DirectoryExperienceProps {
  eyebrow: string;
  title: string;
  description: string;
  heroImage: string;
  heroImageAlt: string;
  guestHint: string;
  directoryTitle: string;
  directoryDescription: string;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel: string;
  clubList: DirectoryClubList;
}

export interface CreditsExperienceProps {
  eyebrow: string;
  title: string;
  description: string;
  contributorsTitle: string;
  contributorsDescription: string;
  heroLinkLabel: string;
  recognitionNote: string;
  suggestionTitle: string;
  suggestionDescription: string;
  suggestionLinkLabel: string;
  suggestionLinkUrl: string;
  sectionEyebrow: string;
  backLinkLabel: string;
  creditAreas: EditableCreditArea[];
  contributors?: LegacyContributor[];
}

export interface TextSectionProps {
  heading: string;
  body: string;
}




export interface ClubHeroProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  backgroundImage: string;
  layout: 'split' | 'full';
  theme: 'navy' | 'crimson';
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
}

export interface AnnouncementBannerProps {
  label: string;
  message: string;
  variant: 'navy' | 'maroon' | 'gold';
  dismissible: boolean;
}

export interface MeetingScheduleCardProps {
  heading: string;
  days: string;
  time: string;
  room: string;
  campusLocation: string;
  calendarUrl: string;
  virtualLinkUrl: string;
}

export interface RosterMember {
  name: string;
  role: string;
  detail: string;
  email: string;
}

export interface RosterAndLeadershipProps {
  heading: string;
  subheading: string;
  members: RosterMember[];
}

export interface AchievementItem {
  year: string;
  competition: string;
  placement: string;
  notes: string;
}

export interface AchievementsTimelineProps {
  heading: string;
  achievements: AchievementItem[];
}

export interface GalleryPhoto {
  imageUrl: string;
  caption: string;
  credit: string;
}

export interface PhotoGalleryProps {
  heading: string;
  photos: GalleryPhoto[];
}

export interface ResourceLink {
  title: string;
  fileType: string;
  url: string;
}

export interface RichTextAndResourcesProps {
  heading: string;
  body: string;
  resources: ResourceLink[];
}

export type PioneerPuckProps = {
  DirectoryExperience: DirectoryExperienceProps;
  CreditsExperience: CreditsExperienceProps;
  TextSection: TextSectionProps;
  ClubHero: ClubHeroProps;
  AnnouncementBanner: AnnouncementBannerProps;
  MeetingScheduleCard: MeetingScheduleCardProps;
  RosterAndLeadership: RosterAndLeadershipProps;
  AchievementsTimeline: AchievementsTimelineProps;
  PhotoGallery: PhotoGalleryProps;
  RichTextAndResources: RichTextAndResourcesProps;
};


export const puckConfig: Config<PioneerPuckProps> = {
  categories: {
    portal: {
      title: 'Portal Pages',
      components: ['DirectoryExperience', 'CreditsExperience', 'TextSection'],
    },
    hero: {
      title: 'Header & Notices',
      components: ['ClubHero', 'AnnouncementBanner'],
    },
    operations: {
      title: 'Schedule & People',
      components: ['MeetingScheduleCard', 'RosterAndLeadership'],
    },
    content: {
      title: 'Honors, Media & Charter',
      components: ['AchievementsTimeline', 'PhotoGallery', 'RichTextAndResources'],
    },
  },
  components: {
    DirectoryExperience: {
      label: 'Club Directory & Campus Hub',
      fields: {
        eyebrow: { type: 'text', label: 'Eyebrow' },
        title: { type: 'text', label: 'Page Heading' },
        description: { type: 'textarea', label: 'Introduction' },
        heroImage: { type: 'text', label: 'Hero Image URL' },
        heroImageAlt: { type: 'text', label: 'Hero Image Description' },
        guestHint: { type: 'text', label: 'Guest Message' },
        directoryTitle: { type: 'text', label: 'Directory Heading' },
        directoryDescription: { type: 'textarea', label: 'Directory Introduction' },
        searchPlaceholder: { type: 'text', label: 'Search Placeholder' },
        emptyTitle: { type: 'text', label: 'No Results Heading' },
        emptyDescription: { type: 'textarea', label: 'No Results Message' },
        emptyActionLabel: { type: 'text', label: 'No Results Button' },
        clubList: { type: 'custom', label: 'Clubs in Directory', render: ({ value, onChange, readOnly }) => <Suspense fallback={<p>Loading clubs…</p>}><DirectoryClubListField value={value} onChange={onChange} readOnly={readOnly} /></Suspense> },
      },
      defaultProps: {
        eyebrow: 'Pioneer Charter School of Science',
        title: 'Student Organizations Across Every Pioneer Campus',
        description: 'Find student clubs and activities across Pioneer campuses.',
        ...DIRECTORY_CONTENT_DEFAULTS,
        clubList: emptyDirectoryClubList(),
      },
      render: publicRenderers.DirectoryExperience,
    },
    CreditsExperience: {
      label: 'Credits & Contributors',
      fields: {
        eyebrow: { type: 'text', label: 'Eyebrow' },
        title: { type: 'text', label: 'Page Heading' },
        description: { type: 'textarea', label: 'Introduction' },
        contributorsTitle: { type: 'text', label: 'Contributors Heading' },
        contributorsDescription: { type: 'textarea', label: 'Contributors Introduction' },
        heroLinkLabel: { type: 'text', label: 'Jump Link Label' },
        sectionEyebrow: { type: 'text', label: 'Contributors Eyebrow' },
        backLinkLabel: { type: 'text', label: 'Back to Clubs Label' },
        recognitionNote: { type: 'textarea', label: 'Note Below Contribution Areas' },
        suggestionTitle: { type: 'text', label: 'Correction Card Heading' },
        suggestionDescription: { type: 'textarea', label: 'Correction Card Text' },
        suggestionLinkLabel: { type: 'text', label: 'Correction Link Label' },
        suggestionLinkUrl: { type: 'text', label: 'Correction Link URL' },
        creditAreas: {
          type: 'array',
          label: 'Contribution Areas',
          getItemSummary: (area) => area.title || 'Untitled area',
          arrayFields: {
            title: { type: 'text', label: 'Area Heading' },
            description: { type: 'textarea', label: 'What This Area Recognizes' },
            people: {
              type: 'array',
              label: 'People in This Area',
              getItemSummary: (person) => person.name || 'New contributor',
              arrayFields: {
                name: { type: 'text', label: 'Full Name' },
                role: { type: 'text', label: 'Role' },
                contribution: { type: 'textarea', label: 'Specific Contribution' },
                url: { type: 'text', label: 'Website URL (optional)' },
                schoolName: { type: 'text', label: 'School Name (optional)' },
                schoolUrl: { type: 'text', label: 'School URL (optional)' },
              },
              defaultItemProps: { name: '', role: '', contribution: '', url: '', schoolName: '', schoolUrl: '' },
            },
          },
          defaultItemProps: { title: 'New contribution area', description: '', people: [] },
          min: 1,
        },
      },
      defaultProps: {
        ...CREDIT_PAGE_COPY,
        creditAreas: defaultCreditAreas(),
      },
      render: publicRenderers.CreditsExperience,
    },
    TextSection: {
      label: 'Text Section',
      fields: {
        heading: { type: 'text', label: 'Heading' },
        body: { type: 'textarea', label: 'Body' },
      },
      defaultProps: { heading: 'New section', body: 'Add your content here.' },
      render: publicRenderers.TextSection,
    },
    ClubHero: {
      label: 'Club Hero Banner',
      fields: {
        eyebrow: { type: 'text', label: 'Campus & Discipline Eyebrow' },
        title: { type: 'text', label: 'Club Title' },
        subtitle: { type: 'textarea', label: 'Mission Summary' },
        backgroundImage: { type: 'text', label: 'Hero Image URL' },
        layout: {
          type: 'radio',
          label: 'Layout Style',
          options: [
            { label: 'Split Editorial', value: 'split' },
            { label: 'Full-Width Banner', value: 'full' },
          ],
        },
        theme: {
          type: 'radio',
          label: 'Campus Accent',
          options: [
            { label: 'PCSS Navy (#0B2240)', value: 'navy' },
            { label: 'PCSS Crimson (#8B1E24)', value: 'crimson' },
          ],
        },
        primaryCtaLabel: { type: 'text', label: 'Primary Button Label' },
        primaryCtaHref: { type: 'text', label: 'Primary Button Link' },
        secondaryCtaLabel: { type: 'text', label: 'Secondary Button Label' },
        secondaryCtaHref: { type: 'text', label: 'Secondary Button Link' },
      },
      defaultProps: {
        eyebrow: 'School · Category',
        title: 'Club Name',
        subtitle: 'Describe this club.',
        backgroundImage: GENERATED_IMAGES.campusHero,
        layout: 'split',
        theme: 'navy',
        primaryCtaLabel: 'Meeting Details',
        primaryCtaHref: '#schedule',
        secondaryCtaLabel: 'Browse Clubs',
        secondaryCtaHref: '/',
      },
      render: publicRenderers.ClubHero,
    },

    AnnouncementBanner: {
      label: 'Announcement Banner',
      fields: {
        label: { type: 'text', label: 'Notice Label' },
        message: { type: 'textarea', label: 'Announcement Message' },
        variant: {
          type: 'select',
          label: 'Banner Theme',
          options: [
            { label: 'Pioneer Navy', value: 'navy' },
            { label: 'Pioneer Maroon', value: 'maroon' },
            { label: 'Academic Gold', value: 'gold' },
          ],
        },
        dismissible: {
          type: 'radio',
          label: 'Allow Dismiss',
          options: [
            { label: 'Yes', value: true },
            { label: 'Pinned (No Dismiss)', value: false },
          ],
        },
      },
      defaultProps: {
        label: 'Announcement',
        message: 'Add a current announcement.',
        variant: 'gold',
        dismissible: true,
      },
      render: publicRenderers.AnnouncementBanner,
    },

    MeetingScheduleCard: {
      label: 'Meeting Schedule Card',
      fields: {
        heading: { type: 'text', label: 'Section Heading' },
        days: { type: 'text', label: 'Meeting Days' },
        time: { type: 'text', label: 'Meeting Time' },
        room: { type: 'text', label: 'Room / Lab' },
        campusLocation: { type: 'text', label: 'Campus Address' },
        calendarUrl: { type: 'text', label: 'Google Calendar URL' },
        virtualLinkUrl: { type: 'text', label: 'Zoom / Google Meet URL' },
      },
      defaultProps: {
        heading: 'Weekly Schedule & Room Logistics',
        days: '',
        time: '',
        room: '',
        campusLocation: '',
        calendarUrl: '',
        virtualLinkUrl: '',
      },
      render: publicRenderers.MeetingScheduleCard,
    },

    RosterAndLeadership: {
      label: 'Roster & Leadership',
      fields: {
        heading: { type: 'text', label: 'Section Heading' },
        subheading: { type: 'textarea', label: 'Description' },
        members: {
          type: 'array',
          label: 'Advisors & Student Officers',
          arrayFields: {
            name: { type: 'text', label: 'Full Name' },
            role: { type: 'text', label: 'Role / Title' },
            detail: { type: 'text', label: 'Department or Grade' },
            email: { type: 'text', label: 'Contact Email' },
          },
          defaultItemProps: {
            name: 'Member name',
            role: 'Role',
            detail: '',
            email: '',
          },
        },
      },
      defaultProps: {
        heading: 'Faculty Advisors & Student Leadership',
        subheading: 'Meet the people who support this club.',
        members: [],
      },
      render: publicRenderers.RosterAndLeadership,
    },

    AchievementsTimeline: {
      label: 'Achievements Timeline',
      fields: {
        heading: { type: 'text', label: 'Section Heading' },
        achievements: {
          type: 'array',
          label: 'Awards & Milestones',
          arrayFields: {
            year: { type: 'text', label: 'Academic Year' },
            competition: { type: 'text', label: 'Tournament / Event' },
            placement: { type: 'text', label: 'Honor / Placement' },
            notes: { type: 'textarea', label: 'Details' },
          },
          defaultItemProps: {
            year: '',
            competition: 'Event name',
            placement: '',
            notes: '',
          },
        },
      },
      defaultProps: {
        heading: 'Recent Honors & Competition Milestones',
        achievements: [],
      },
      render: publicRenderers.AchievementsTimeline,
    },

    PhotoGallery: {
      label: 'Photo Gallery',
      fields: {
        heading: { type: 'text', label: 'Gallery Heading' },
        photos: {
          type: 'array',
          label: 'Gallery Items',
          arrayFields: {
            imageUrl: { type: 'text', label: 'Photo URL' },
            caption: { type: 'text', label: 'Caption' },
            credit: { type: 'text', label: 'Photo Credit' },
          },
          defaultItemProps: {
            imageUrl: '',
            caption: 'Photo caption',
            credit: '',
          },
        },
      },
      defaultProps: {
        heading: 'Workshop & Competition Archive',
        photos: [],
      },
      render: publicRenderers.PhotoGallery,
    },

    RichTextAndResources: {
      label: 'Charter & Resources',
      fields: {
        heading: { type: 'text', label: 'Section Heading' },
        body: { type: 'textarea', label: 'Editorial Body Copy' },
        resources: {
          type: 'array',
          label: 'Downloadable Forms & Guides',
          arrayFields: {
            title: { type: 'text', label: 'Document Title' },
            fileType: { type: 'text', label: 'Format & Size' },
            url: { type: 'text', label: 'Document Link' },
          },
          defaultItemProps: {
            title: 'Resource title',
            fileType: '',
            url: '',
          },
        },
      },
      defaultProps: {
        heading: 'Charter, Syllabus & Permission Packets',
        body: 'Add club resources and useful information here.',
        resources: [],
      },
      render: publicRenderers.RichTextAndResources,
    },
  },
};
