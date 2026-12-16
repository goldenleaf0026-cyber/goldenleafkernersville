import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getMongoDb } from '@/lib/mongodb';
import { isMongoBackend } from '@/lib/data-backend';
import { defaultPopups, popupConfigSchema, popupKinds, type PopupConfig } from './popup-config';

const ID = 'entry-popups';
export async function readPopups(): Promise<PopupConfig> {
  const raw = isMongoBackend()
    ? (await (await getMongoDb()).collection<{ _id: string; config: unknown }>('siteSettings').findOne({_id: ID}))?.config
    : (await prisma.popupSettings.findUnique({where: {id: ID}}))?.config;
  return raw == null ? defaultPopups : popupConfigSchema.parse(raw);
}
export async function savePopups(input: PopupConfig): Promise<PopupConfig> {
  const previous = await readPopups();
  const config = popupConfigSchema.parse(input);
  for (const kind of popupKinds) {
    const {revision: _, ...next} = config[kind];
    const {revision, ...old} = previous[kind];
    config[kind].revision = JSON.stringify(next) === JSON.stringify(old) ? revision : randomUUID();
  }
  if (isMongoBackend()) {
    await (await getMongoDb()).collection<{ _id: string; config: PopupConfig; updatedAt: Date }>('siteSettings')
      .updateOne({_id: ID}, {$set: {config, updatedAt: new Date()}}, {upsert: true});
  } else {
    const json = config as unknown as Prisma.InputJsonValue;
    await prisma.popupSettings.upsert({where: {id: ID}, create: {id: ID, config: json}, update: {config: json}});
  }
  return config;
}
