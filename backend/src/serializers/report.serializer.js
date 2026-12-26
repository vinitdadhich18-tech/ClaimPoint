export function serializePublicReport(report) {
  if (!report) return null;
  return {
    _id: report._id,
    kind: report.kind,
    itemName: report.itemName,
    category: report.category,
    description: report.description,
    locationId: report.locationId,
    locationDetail: report.locationDetail || '',
    eventDate: report.eventDate,
    additionalInfo: report.additionalInfo || '',
    status: report.status,
    custody: report.custody,
    publicImageIds: report.publicImageIds || [],
    expiresAt: report.expiresAt || null,
    createdAt: report.createdAt,
  };
}
