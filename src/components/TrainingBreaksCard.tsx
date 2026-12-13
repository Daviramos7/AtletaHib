import { useState } from 'react';
import { Calendar, Plane, Trash2 } from 'lucide-react';
import {
  activeBreakFor,
  formatBreakDayMonth,
  listActiveAndUpcomingBreaks,
  returnWindowEndDate,
  returnWindowFor,
  TRAINING_BREAK_LABEL_MAX_LENGTH,
  type TrainingBreak,
} from '../domain/trainingBreaks';

export interface ScheduleBreakPayload {
  start_date: string;
  end_date: string | null;
  label: string | null;
}

interface TrainingBreaksCardProps {
  breaks: TrainingBreak[];
  todayKey: string;
  unavailable?: boolean;
  busy?: boolean;
  onStartToday: () => Promise<void> | void;
  onEndBreak: (breakId: string) => Promise<void> | void;
  onScheduleBreak: (payload: ScheduleBreakPayload) => Promise<void> | void;
  onDeleteBreak: (breakId: string) => Promise<void> | void;
}

export default function TrainingBreaksCard({
  breaks,
  todayKey,
  unavailable = false,
  busy = false,
  onStartToday,
  onEndBreak,
  onScheduleBreak,
  onDeleteBreak,
}: TrainingBreaksCardProps) {
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [startDate, setStartDate] = useState(todayKey);
  const [endDate, setEndDate] = useState('');
  const [label, setLabel] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (unavailable) {
    return (
      <section className="simple-panel gym-history-v42" aria-label="Viagem e pausa de treino">
        <div className="simple-section-head">
          <div>
            <p className="eyebrow">Viagem / pausa</p>
            <p className="muted-text">Modo viagem indisponível neste ambiente.</p>
          </div>
        </div>
      </section>
    );
  }

  const activeBreak = activeBreakFor(breaks, todayKey);
  const returnActive = returnWindowFor(breaks, todayKey);
  const returnUntil = returnWindowEndDate(breaks, todayKey);
  const upcomingBreaks = listActiveAndUpcomingBreaks(breaks, todayKey);

  async function handleScheduleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!startDate) {
      setFormError('Informe a data de início.');
      return;
    }
    if (endDate && endDate < startDate) {
      setFormError('A data de fim deve ser igual ou posterior à data de início.');
      return;
    }
    await onScheduleBreak({
      start_date: startDate,
      end_date: endDate || null,
      label: label.trim() || null,
    });
    setScheduleOpen(false);
    setStartDate(todayKey);
    setEndDate('');
    setLabel('');
  }

  return (
    <section className="simple-panel gym-history-v42" aria-label="Viagem e pausa de treino">
      <div className="simple-section-head">
        <div>
          <p className="eyebrow">Viagem / pausa</p>
          {activeBreak ? (
            <h3>
              Em pausa desde {formatBreakDayMonth(activeBreak.start_date)}
              {activeBreak.label ? ` · ${activeBreak.label}` : ''}
            </h3>
          ) : (
            <h3>Dias de viagem fora da meta</h3>
          )}
          <p className="muted-text">
            {activeBreak
              ? 'Dias de pausa não contam na meta semanal. Ao voltar, a primeira semana vem com cargas mais leves.'
              : 'Marque viagens para pausar a meta semanal e ativar a semana de retomada na volta.'}
          </p>
        </div>
        {activeBreak && <span className="pill"><Plane size={14} aria-hidden="true" /> Em pausa</span>}
      </div>

      {returnActive && returnUntil && (
        <div className="weekly-reason-v42" role="status">
          <strong>Semana de retomada: cargas mais leves até {formatBreakDayMonth(returnUntil)}</strong>
          <span>O treino adaptativo está no modo de retorno após a sua viagem.</span>
        </div>
      )}

      <div className="form-actions">
        {activeBreak ? (
          <button
            className="primary-btn"
            type="button"
            onClick={() => onEndBreak(activeBreak.id)}
            disabled={busy}
          >
            {busy ? 'Salvando…' : 'Voltei'}
          </button>
        ) : (
          <button
            className="primary-btn"
            type="button"
            onClick={onStartToday}
            disabled={busy}
          >
            <Plane size={16} aria-hidden="true" /> {busy ? 'Salvando…' : 'Marcar viagem a partir de hoje'}
          </button>
        )}
        <button
          className="ghost-btn"
          type="button"
          aria-expanded={scheduleOpen}
          onClick={() => {
            setFormError(null);
            setScheduleOpen((open) => !open);
          }}
          disabled={busy}
        >
          <Calendar size={16} aria-hidden="true" /> Agendar período
        </button>
      </div>

      {scheduleOpen && (
        <form onSubmit={handleScheduleSubmit} className="gym-history-v42">
          <div className="session-fields-v32">
            <label>
              Data de início
              <input
                type="date"
                required
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </label>
            <label>
              Data de fim (opcional)
              <input
                type="date"
                min={startDate || undefined}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
          </div>
          <label>
            Rótulo (opcional)
            <input
              type="text"
              maxLength={TRAINING_BREAK_LABEL_MAX_LENGTH}
              placeholder="Ex.: Natal em Petrolina, João Pessoa"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          {formError && <p className="muted-text" role="alert">{formError}</p>}
          <div className="form-actions">
            <button className="primary-btn" type="submit" disabled={busy}>
              {busy ? 'Salvando…' : 'Salvar período'}
            </button>
            <button
              className="ghost-btn"
              type="button"
              onClick={() => {
                setScheduleOpen(false);
                setFormError(null);
              }}
              disabled={busy}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {upcomingBreaks.length > 0 && (
        <div className="gym-history-list-v42">
          {upcomingBreaks.map((item) => (
            <div key={item.id} className="simple-section-head">
              <div>
                <strong>{formatBreakRange(item)}</strong>
                {item.label ? <p className="muted-text">{item.label}</p> : null}
              </div>
              <button
                className="ghost-btn"
                type="button"
                aria-label={`Apagar período ${formatBreakRange(item)}`}
                onClick={() => onDeleteBreak(item.id)}
                disabled={busy}
              >
                <Trash2 size={15} aria-hidden="true" /> Apagar
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function formatBreakRange(item: TrainingBreak): string {
  const start = formatBreakDayMonth(item.start_date);
  if (!item.end_date) return `Desde ${start} · em aberto`;
  if (item.end_date === item.start_date) return start;
  return `${start} — ${formatBreakDayMonth(item.end_date)}`;
}
