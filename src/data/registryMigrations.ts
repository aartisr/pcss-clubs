import { GENERATED_IMAGES, INITIAL_CLUBS, type Club } from './registry';

/** Refresh fields that still match the old PCSS II Robotics sample, preserving browser edits. */
export function refreshSeedClubDetails(clubs: Club[]): Club[] {
  const current = INITIAL_CLUBS.find((club) => club.id === 'club-pcss2-robotics');
  if (!current) return clubs;
  return clubs.map((club) => {
    if (club.id !== current.id) return club;
    return {
      ...club,
      name: club.name === 'Saugus VEX & Autonomous Robotics' ? current.name : club.name,
      shortDescription: club.shortDescription === 'Rapid CAD prototyping, PID drivetrain tuning, and autonomous sensor fusion for VEX V5 High School competitions.' ? current.shortDescription : club.shortDescription,
      advisorName: club.advisorName === 'Mr. Samuel Okafor' || club.advisorName === '' ? current.advisorName : club.advisorName,
      advisorEmail: club.advisorEmail === 'sokafor@pioneercss.org' || club.advisorEmail === '' ? current.advisorEmail : club.advisorEmail,
      studentLead: club.studentLead === 'Lucas Ferreira (Lead Programmer, ’27)' || club.studentLead === '' ? current.studentLead : club.studentLead,
      meetingDays: club.meetingDays.length === 0 ? current.meetingDays : club.meetingDays,
      meetingTime: club.meetingTime === '3:10 PM – 5:15 PM' || club.meetingTime === '' ? current.meetingTime : club.meetingTime,
      roomNumber: club.roomNumber === 'Fab Lab 112' || club.roomNumber === '' ? current.roomNumber : club.roomNumber,
      memberCount: club.memberCount === 31 || club.memberCount === 0 ? current.memberCount : club.memberCount,
      coverImage: club.coverImage === GENERATED_IMAGES.roboticsLab ? current.coverImage : club.coverImage,
      openEnrollment: current.openEnrollment,
    };
  });
}
