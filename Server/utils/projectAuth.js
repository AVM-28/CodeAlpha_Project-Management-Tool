/**
 * Project Authorization & Membership Helpers
 */

function toIdString(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val._id) return val._id.toString();
  return val.toString();
}

function getMemberRole(project, userId) {
  const uid = toIdString(userId);
  if (!project || !uid) return null;

  if (toIdString(project.owner) === uid) {
    return 'Project Owner';
  }

  const member = (project.members || []).find((m) => toIdString(m.user) === uid);
  return member ? member.role : null;
}

function isProjectMember(project, userId) {
  return Boolean(getMemberRole(project, userId));
}

function isProjectAdminOrOwner(project, userId) {
  const role = getMemberRole(project, userId);
  return role === 'Project Owner' || role === 'Admin';
}

function getProjectMemberIds(project) {
  const ids = new Set();
  if (project?.owner) ids.add(toIdString(project.owner));
  for (const m of project?.members || []) {
    if (m.user) ids.add(toIdString(m.user));
  }
  return Array.from(ids);
}

module.exports = {
  toIdString,
  getMemberRole,
  isProjectMember,
  isProjectAdminOrOwner,
  getProjectMemberIds,
};
