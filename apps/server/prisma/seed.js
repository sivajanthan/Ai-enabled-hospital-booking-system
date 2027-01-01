import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/utils/password.js';

const prisma = new PrismaClient();

async function seed() {
  console.log('🌱 Seeding AuraCare Hospital database...');

  // 1. Default AI Governance Policy
  await prisma.aiGovernancePolicy.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      aiEnabled: true,
      modelName: 'gpt-4o-mini',
      maxTokensPerReply: 350,
      dailyTokenLimit: 100000,
      disclaimer:
        'AI Governance Active: Scheduling & department guidance only — never medical diagnosis or prescriptions.',
    },
  });

  // 2. Seed Bootstrap Admin (mustChangePassword = true enforces immediate secure password rotation!)
  const adminEmail = 'admin@auracare.hospital';
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const adminHash = await hashPassword('ChangeMe@Admin2026!');
    await prisma.user.create({
      data: {
        fullName: 'Chief Hospital Admin',
        email: adminEmail,
        phoneWhatsapp: '+15550100001',
        passwordHash: adminHash,
        role: 'ADMIN',
        mustChangePassword: true,
        passwordHistory: { create: { passwordHash: adminHash } },
      },
    });
  }

  // 3. Seed Demo Patient
  const patientEmail = 'patient@auracare.hospital';
  const existingPatient = await prisma.user.findUnique({ where: { email: patientEmail } });
  if (!existingPatient) {
    const patientHash = await hashPassword('Patient@Aura2026!');
    await prisma.user.create({
      data: {
        fullName: 'Amina Perera',
        email: patientEmail,
        phoneWhatsapp: '+94771234567',
        passwordHash: patientHash,
        role: 'PATIENT',
        mustChangePassword: false,
        passwordHistory: { create: { passwordHash: patientHash } },
      },
    });
  }

  // 4. Departments
  const departmentSpecs = [
    { name: 'Cardiology', description: 'Heart health, blood pressure, ECG, and preventive cardiac care.' },
    { name: 'Neurology', description: 'Migraines, nerve disorders, sleep & brain health consultations.' },
    { name: 'Orthopedics', description: 'Bone, joint, knee, spine, and sports injury rehabilitation.' },
    { name: 'Pediatrics', description: 'Comprehensive infants, children, and adolescent care.' },
    { name: 'Dermatology', description: 'Skin conditions, allergies, eczema, and clinical dermatology.' },
    { name: 'General Medicine', description: 'Primary care, fever, preventive checkups, and chronic care.' },
  ];

  const deptMap = {};
  for (const spec of departmentSpecs) {
    const dept = await prisma.department.upsert({
      where: { name: spec.name },
      update: {},
      create: spec,
    });
    deptMap[spec.name] = dept.id;
  }

  // 5. Specialists
  const existingDoctors = await prisma.doctor.count();
  if (existingDoctors === 0) {
    await prisma.doctor.createMany({
      data: [
        {
          departmentId: deptMap.Cardiology,
          fullName: 'Dr. Elena Vance',
          specialty: 'Senior Interventional Cardiologist',
          bio: '14+ years specializing in preventive cardiology, arrhythmias, and hypertension management.',
          experienceYears: 14,
          consultationFee: 95,
          rating: 4.9,
          availableSlotsJson: JSON.stringify(['09:00', '09:30', '10:30', '11:30', '14:00', '15:30']),
        },
        {
          departmentId: deptMap.Neurology,
          fullName: 'Dr. Aravind Nair',
          specialty: 'Consultant Neurologist',
          bio: 'Expert in chronic migraine treatment, peripheral neuropathy, and diagnostic sleep medicine.',
          experienceYears: 11,
          consultationFee: 90,
          rating: 4.9,
          availableSlotsJson: JSON.stringify(['09:30', '10:00', '11:00', '13:30', '15:00', '16:00']),
        },
        {
          departmentId: deptMap.Orthopedics,
          fullName: 'Dr. Marcus Thorne',
          specialty: 'Orthopedic & Sports Surgeon',
          bio: 'Minimally invasive knee, shoulder, and spine recovery plans for active adults.',
          experienceYears: 12,
          consultationFee: 85,
          rating: 4.8,
          availableSlotsJson: JSON.stringify(['09:00', '10:00', '11:00', '14:00', '14:30', '16:00']),
        },
        {
          departmentId: deptMap.Pediatrics,
          fullName: 'Dr. Priya Senanayake',
          specialty: 'Lead Pediatrician',
          bio: 'Compassionate developmental pediatrics, immunization planning, and childhood wellness.',
          experienceYears: 9,
          consultationFee: 65,
          rating: 5.0,
          availableSlotsJson: JSON.stringify(['08:30', '09:30', '10:30', '13:00', '14:30', '15:30']),
        },
        {
          departmentId: deptMap.Dermatology,
          fullName: 'Dr. Sofia Alvarez',
          specialty: 'Clinical Dermatologist',
          bio: 'Evidence-based dermatology for eczema, acne, skin allergies, and mole screening.',
          experienceYears: 8,
          consultationFee: 75,
          rating: 4.8,
          availableSlotsJson: JSON.stringify(['10:00', '10:30', '11:30', '14:00', '15:00', '16:30']),
        },
        {
          departmentId: deptMap['General Medicine'],
          fullName: 'Dr. Daniel Okafor',
          specialty: 'Internal Medicine Specialist',
          bio: 'Comprehensive adult primary care, metabolic screening, and long-term preventive wellness.',
          experienceYears: 10,
          consultationFee: 55,
          rating: 4.9,
          availableSlotsJson: JSON.stringify(['08:30', '09:00', '10:00', '11:00', '13:30', '15:00']),
        },
      ],
    });
  }

  console.log('✅ AuraCare seed completed!');
  console.log('   Admin:   admin@auracare.hospital / ChangeMe@Admin2026! (forced password rotation enabled)');
  console.log('   Patient: patient@auracare.hospital / Patient@Aura2026!');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
