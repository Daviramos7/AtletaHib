import { describe, expect, it } from 'vitest';
import { normalizeCardioImportPayload } from './cardioService';
import { buildMealRowKey, normalizeMealImportPayload } from './mealService';
import { normalizeSleepImportPayload } from './sleepService';
import { normalizeWearableWorkoutPayload } from './strengthWearableService';
import { classifyNotice, noticeText } from '../utils/notices';

describe('importações JSON', () => {
  it('bloqueia comida sem data', () => {
    expect(() => normalizeMealImportPayload({ items: [{ name: 'Peixe', grams: 150, kcal: 210 }] })).toThrow(/sem data/i);
  });

  it('gera a mesma chave para a mesma comida reimportada', () => {
    const payload = normalizeMealImportPayload({ date: '2026-07-10', meal_type: 'jantar', items: [{ name: 'Peixe', grams: 150, kcal: 210 }] });
    const row = { log_date: payload.log_date, ...payload.items[0] };
    expect(buildMealRowKey(row)).toBe(buildMealRowKey({ ...row }));
  });

  it('bloqueia duration ambíguo e aceita 20:08', () => {
    expect(() => normalizeCardioImportPayload({ date: '2026-07-10', duration: 20 })).toThrow(/duração válida/i);
    expect(normalizeCardioImportPayload({ date: '2026-07-10', duration_seconds: 1208 }).duration_seconds).toBe(1208);
  });

  it('mantém cardio manual/importado sem distância como null', () => {
    expect(normalizeCardioImportPayload({ date: '2026-07-10', duration_minutes: 20 }).distance_km).toBeNull();
  });

  it('mantém o mesmo fingerprint ao importar o mesmo cardio duas vezes', () => {
    const raw = { date: '2026-07-10', start_time: '18:10', activity_type: 'treadmill', duration_seconds: 1208, distance_km: 2.01 };
    expect(normalizeCardioImportPayload(raw).dedupe_key).toBe(normalizeCardioImportPayload({ ...raw }).dedupe_key);
  });

  it('preserva execução real de 25 minutos sem aplicar o teto da prescrição', () => {
    const cardio = normalizeCardioImportPayload({ date: '2026-07-10', start_time: '18:10', activity_type: 'treadmill', duration_minutes: 25, distance_km: 2.5 });
    expect(cardio.duration_seconds).toBe(1500);
    expect(cardio.distance_km).toBe(2.5);
  });

  it('mantém as flags anti-duplicidade do Health Connect', () => {
    expect(normalizeCardioImportPayload({ date: '2026-07-10', duration_seconds: 1208 })).toMatchObject({
      counts_toward_daily_totals: false,
      metrics_may_already_exist_in_health_connect: true,
    });
  });

  it('preserva distância do wearable sem tratá-la como média', () => {
    expect(normalizeCardioImportPayload({ date: '2026-07-10', duration_seconds: 1208, distance_km: 2.01 })).toMatchObject({ distance_km: 2.01, distance_source: 'wearable' });
  });

  it('aceita distância da esteira como fonte explícita', () => {
    expect(normalizeCardioImportPayload({ date: '2026-07-10', duration_seconds: 1208, distance_km: 2.0, distance_source: 'treadmill' }).distance_source).toBe('treadmill');
  });

  it('mantém wearable de força como complemento vinculável', () => {
    expect(normalizeWearableWorkoutPayload({ date: '2026-07-10', duration_seconds: 1800, workout_session_id: 'session-1' })).toMatchObject({
      workout_session_id: 'session-1',
      counts_toward_daily_totals: false,
      metrics_may_already_exist_in_health_connect: true,
    });
  });

  it('atribui sono cruzando meia-noite ao dia do despertar', () => {
    const sleep = normalizeSleepImportPayload({ date: '2026-07-10', sleep_start: '22:57', sleep_end: '06:20', duration_minutes: 443 });
    const start = new Date(sleep.sleep_start_at);
    const end = new Date(sleep.sleep_end_at);
    expect(start.getDate()).toBe(9);
    expect(end.getDate()).toBe(10);
  });
});

describe('validação de enums na importação JSON', () => {
  const baseCardio = { date: '2026-07-10', duration_seconds: 1200 };
  const baseSleep = { date: '2026-07-10', sleep_start: '23:00', sleep_end: '06:30', duration_minutes: 450 };
  const baseMeal = { date: '2026-07-10', items: [{ food_name: 'Peixe', grams: 150, kcal: 210 }] };
  const baseStrength = { date: '2026-07-10', duration_seconds: 2400 };

  it('valida cardio.distance_source (válido, normalização, inválido e default)', () => {
    expect(normalizeCardioImportPayload({ ...baseCardio, distance_km: 2.0, distance_source: 'manual' }).distance_source).toBe('manual');
    expect(normalizeCardioImportPayload({ ...baseCardio, distance_km: 2.0, distance_source: ' Wearable ' }).distance_source).toBe('wearable');
    expect(normalizeCardioImportPayload({ ...baseCardio, distance_km: 2.0 }).distance_source).toBe('wearable');
    expect(normalizeCardioImportPayload({ ...baseCardio }).distance_source).toBeNull();
    expect(() => normalizeCardioImportPayload({ ...baseCardio, distance_km: 2.0, distance_source: 'esteira' }))
      .toThrow('distance_source: "esteira" não é aceito; use wearable, treadmill ou manual.');
  });

  it('normaliza cardio.activity_type com apelidos e fallback para other', () => {
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: 'outdoor_run' }).activity_type).toBe('outdoor_run');
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: ' Treadmill ' }).activity_type).toBe('treadmill');
    expect(normalizeCardioImportPayload({ ...baseCardio, type: 'cardio_session' }).activity_type).toBe('other');
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: 'Esteira' }).activity_type).toBe('treadmill');
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: 'corrida' }).activity_type).toBe('outdoor_run');
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: 'Caminhada' }).activity_type).toBe('walk');
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: 'bicicleta' }).activity_type).toBe('bike');
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: 'elíptico' }).activity_type).toBe('elliptical');
    expect(normalizeCardioImportPayload({ ...baseCardio, activity_type: 'yoga' }).activity_type).toBe('other');
  });

  it('normaliza cardio.import_method com default screenshot_json e fallback para other', () => {
    expect(normalizeCardioImportPayload({ ...baseCardio, import_method: 'health_connect_inferred' }).import_method).toBe('health_connect_inferred');
    expect(normalizeCardioImportPayload({ ...baseCardio, import_method: 'Manual' }).import_method).toBe('manual');
    expect(normalizeCardioImportPayload({ ...baseCardio }).import_method).toBe('screenshot_json');
    expect(normalizeCardioImportPayload({ ...baseCardio, import_method: 'print' }).import_method).toBe('other');
  });

  it('normaliza cardio.confidence com fallback para manual_review', () => {
    expect(normalizeCardioImportPayload({ ...baseCardio, confidence: 'high' }).confidence).toBe('high');
    expect(normalizeCardioImportPayload({ ...baseCardio, confidence: 'Medium' }).confidence).toBe('medium');
    expect(normalizeCardioImportPayload({ ...baseCardio }).confidence).toBe('manual_review');
    expect(normalizeCardioImportPayload({ ...baseCardio, confidence: 'alta?' }).confidence).toBe('manual_review');
  });

  it('normaliza sleep.import_method com default screenshot_json e fallback para other', () => {
    expect(normalizeSleepImportPayload({ ...baseSleep, import_method: 'health_connect_corrected' }).import_method).toBe('health_connect_corrected');
    expect(normalizeSleepImportPayload({ ...baseSleep, import_method: 'Screenshot_Json' }).import_method).toBe('screenshot_json');
    expect(normalizeSleepImportPayload({ ...baseSleep }).import_method).toBe('screenshot_json');
    expect(normalizeSleepImportPayload({ ...baseSleep, import_method: 'print' }).import_method).toBe('other');
  });

  it('normaliza sleep.confidence com fallback para manual_review', () => {
    expect(normalizeSleepImportPayload({ ...baseSleep, confidence: 'high' }).confidence).toBe('high');
    expect(normalizeSleepImportPayload({ ...baseSleep, confidence: 'Low' }).confidence).toBe('low');
    expect(normalizeSleepImportPayload({ ...baseSleep }).confidence).toBe('manual_review');
    expect(normalizeSleepImportPayload({ ...baseSleep, confidence: 'alta?' }).confidence).toBe('manual_review');
  });

  it('normaliza meal.meal_type com apelidos e fallback para extra', () => {
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: 'almoco' }).meal_type).toBe('almoco');
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: ' Jantar ' }).meal_type).toBe('jantar');
    expect(normalizeMealImportPayload({ ...baseMeal }).meal_type).toBe('extra');
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: 'Almoço' }).meal_type).toBe('almoco');
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: 'Café da manhã' }).meal_type).toBe('cafe');
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: 'Lanche da manhã' }).meal_type).toBe('lanche1');
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: 'pré-treino' }).meal_type).toBe('lanche2');
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: 'Jantar' }).meal_type).toBe('jantar');
    expect(normalizeMealImportPayload({ ...baseMeal, meal_type: 'ceia qualquer' }).meal_type).toBe('extra');
  });

  it('normaliza meal.confidence com fallback para manual_review', () => {
    expect(normalizeMealImportPayload({ ...baseMeal, confidence: 'medium' }).confidence).toBe('medium');
    expect(normalizeMealImportPayload({ ...baseMeal, confidence: 'High' }).confidence).toBe('high');
    expect(normalizeMealImportPayload({ ...baseMeal }).confidence).toBe('manual_review');
    expect(normalizeMealImportPayload({ ...baseMeal, confidence: 'estimado' }).confidence).toBe('manual_review');
  });

  it('normaliza strength.confidence com fallback para manual_review', () => {
    expect(normalizeWearableWorkoutPayload({ ...baseStrength, confidence: 'high' }).confidence).toBe('high');
    expect(normalizeWearableWorkoutPayload({ ...baseStrength, confidence: 'Manual_Review' }).confidence).toBe('manual_review');
    expect(normalizeWearableWorkoutPayload({ ...baseStrength }).confidence).toBe('manual_review');
    expect(normalizeWearableWorkoutPayload({ ...baseStrength, confidence: 'alta' }).confidence).toBe('manual_review');
  });

  it('preserva a mensagem de erro de enum no aviso da interface', () => {
    let message = '';
    try {
      normalizeCardioImportPayload({ ...baseCardio, distance_km: 2.0, distance_source: 'esteira' });
    } catch (err) {
      message = err instanceof Error ? err.message : String(err);
    }
    expect(classifyNotice(message)).toBe('error');
    expect(noticeText(message)).toBe('distance_source: "esteira" não é aceito; use wearable, treadmill ou manual.');
  });
});
