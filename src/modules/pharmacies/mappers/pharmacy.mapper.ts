import type {
  DayOfWeekValue,
  PharmacyDocumentTypeValue,
  ScheduleTypeValue,
} from '../dto/create-pharmacy.dto.js';
import type {
  PharmacyDocumentStatusValue,
  PharmacyResponseDto,
  PharmacyRoleValue,
  PharmacyStatusValue,
} from '../dto/pharmacy-response.dto.js';

export interface CreatedPharmacyRecord {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  counterPhone: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  pharmacistName: string;
  onpcNumber: string;
  status: PharmacyStatusValue;
  memberRole: PharmacyRoleValue;
  createdAt: Date;
  schedules: Array<{
    id: string;
    type: ScheduleTypeValue;
    dayOfWeek: DayOfWeekValue;
    openTime: string;
    closeTime: string;
  }>;
  documents: Array<{
    id: string;
    type: PharmacyDocumentTypeValue;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    status: PharmacyDocumentStatusValue;
  }>;
}

export function toPharmacyResponseDto(
  record: CreatedPharmacyRecord,
): PharmacyResponseDto {
  return {
    id: record.id,
    name: record.name,
    city: record.city,
    neighborhood: record.neighborhood,
    counterPhone: record.counterPhone,
    landmark: record.landmark,
    latitude: record.latitude,
    longitude: record.longitude,
    pharmacistName: record.pharmacistName,
    onpcNumber: record.onpcNumber,
    status: record.status,
    memberRole: record.memberRole,
    schedules: record.schedules.map((schedule) => ({
      id: schedule.id,
      type: schedule.type,
      dayOfWeek: schedule.dayOfWeek,
      openTime: schedule.openTime,
      closeTime: schedule.closeTime,
    })),
    documents: record.documents.map((doc) => ({
      id: doc.id,
      type: doc.type,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      status: doc.status,
    })),
    createdAt: record.createdAt.toISOString(),
  };
}
