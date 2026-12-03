'use client';

import React from 'react';
import { SIZE_GROUPS, type IndustrialFields, type IndustrialProject } from '../utils/industrialFicha';
import { INDUSTRIAL_PRODUCTION_GROUPS, industrialChoiceState, type IndustrialChoiceGroup } from '../utils/industrialFichaLayout';

interface Props {
  project: IndustrialProject;
  page: string;
  busy: boolean;
  onEdit: (field: keyof IndustrialFields, value: string) => void;
  onImportImage: () => void;
  onImportRapport: () => void;
  onCaptureImage: () => void;
  onClearImage: () => void;
  onChoosePage: (page: string) => void;
  onDropImage: (file: File) => void;
}

function SheetChoice({ choice, namespace, fields, onEdit }: { choice: IndustrialChoiceGroup; namespace: string; fields: IndustrialFields; onEdit: Props['onEdit'] }) {
  const name = `${namespace}-${choice.field}`;
  const { selected, legacyText, complement } = industrialChoiceState(choice, fields);
  const select = (option: string) => {
    if (choice.custom && legacyText && !fields[choice.custom]) onEdit(choice.custom, legacyText);
    if (!choice.custom) { onEdit(choice.field, option); return; }
    const next = selected.includes(option) ? selected.filter(value => value !== option) : [...selected, option];
    onEdit(choice.field, [...choice.options, 'OUTROS'].filter(value => next.includes(value)).join(' | '));
  };
  return <div className={`industrial-sheet-choice ${choice.custom ? '' : 'industrial-sheet-choice-small'}`}>
    <h3 id={`${name}-label`}>{choice.label}</h3>
    <div className="industrial-sheet-choice-list" role={choice.custom ? 'group' : 'radiogroup'} aria-labelledby={`${name}-label`}>
      {choice.options.map(option => <label className="industrial-sheet-option" key={option}>
        <input type={choice.custom ? 'checkbox' : 'radio'} name={name} value={option} checked={selected.includes(option)} onChange={() => select(option)} />
        <span>{option}</span>
      </label>)}
      {choice.custom && <div className="industrial-sheet-custom-row">
        <label className="industrial-sheet-option"><input type="checkbox" name={name} value="__custom__" checked={selected.includes('OUTROS')} onChange={() => select('OUTROS')} /><span>OUTROS</span></label>
        <input type="text" name={choice.custom} aria-label={`${choice.label} Complemento / outros`} placeholder="DIGITE A OPÇÃO" value={complement} maxLength={150} onChange={event => {
          if (!selected.length || legacyText) onEdit(choice.field, 'OUTROS');
          onEdit(choice.custom!, event.target.value);
        }} />
      </div>}
    </div>
  </div>;
}

export function IndustrialFichaSheet({ project, page, busy, onEdit, onImportImage, onImportRapport, onCaptureImage, onClearImage, onChoosePage, onDropImage }: Props) {
  const groupId = project.active_group;
  const group = project.groups[groupId];
  const fields = group.fields_by_page[page];
  const sizes = SIZE_GROUPS[groupId];
  const combined = page === 'todos' || page === 'rapport';
  const image = page === 'rapport' ? group.rapport : group.sizes[page];
  const namespace = `industrial-${groupId}-${page}`;
  const field = (key: keyof IndustrialFields, label: string, placeholder = '', red = false) => <label className={`industrial-sheet-field${red ? ' industrial-sheet-field-red' : ''}`}>
    <span>{label}</span><input name={key} type="text" value={fields[key]} placeholder={placeholder} maxLength={200} onChange={event => onEdit(key, event.target.value)} />
  </label>;
  return <fieldset className="industrial-live-sheet" disabled={busy} aria-label={`Ficha industrial ${combined ? page === 'todos' ? 'todos os tamanhos' : 'rapport' : `tamanho ${page}`}`}>
    <div className="industrial-sheet-header">
      {field('client_code', 'CLIENTE COD:', '', true)}
      <img className="industrial-sheet-logo" src="/assets/industrial-ficha-logo.png" alt="Alphabeto" />
      {field('development_no', 'Nº DESENVOLVIMENTO')}
    </div>
    <div className="industrial-sheet-identification">
      {field('reference', 'REFERÊNCIA:', 'DIGITE A REFERÊNCIA', true)}
      {field('description', 'NOME DA ESTAMPA:', 'DIGITE O NOME DA ESTAMPA', true)}
    </div>
    <p className="industrial-sheet-size">{combined ? `TAM ${sizes.join('-')}` : `TAM ${page}`}</p>
    {page === 'rapport' && <label className="industrial-sheet-rapport-name"><input type="text" name="rapport_label" aria-label="Nome / identificação do rapport" value={fields.rapport_label} placeholder="NOME / IDENTIFICAÇÃO DO RAPPORT" maxLength={200} onChange={event => onEdit('rapport_label', event.target.value)} /></label>}
    <div className="industrial-sheet-image-box" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file && !busy) onDropImage(file); }}>
      {page === 'todos' ? <div className="industrial-sheet-summary" style={{ gridTemplateRows: `repeat(${Math.ceil(sizes.length / 2)}, minmax(0, 1fr))` }}>
        {sizes.map(size => <button type="button" className="industrial-sheet-summary-cell" key={size} aria-label={`Editar tamanho ${size}`} onClick={() => onChoosePage(size)}>
          <span>TAM {size}</span>{group.sizes[size] ? <img src={group.sizes[size]!} alt={`Encaixe tamanho ${size}`} /> : <small>TAMANHO {size} AINDA NÃO CAPTURADO</small>}
        </button>)}
        <button type="button" className="industrial-sheet-summary-cell industrial-sheet-summary-rapport" aria-label="Editar rapport" style={{ gridRow: `1 / span ${Math.ceil(sizes.length / 2)}` }} onClick={() => onChoosePage('rapport')}>
          <span>RAPPORT VIÉS</span>{group.rapport ? <img src={group.rapport} alt="Rapport do viés" /> : <small>IMPORTE O PRINT DO RAPPORT USADO NO VIÉS</small>}
        </button>
      </div> : <div className="industrial-sheet-image" aria-label={page === 'rapport' ? 'Imagem do rapport' : `Imagem do encaixe tamanho ${page}`}>
        {image ? <img src={image} alt={page === 'rapport' ? 'Rapport selecionado' : `Encaixe tamanho ${page}`} /> : <p>{page === 'rapport' ? 'IMPORTE O PRINT DO RAPPORT USADO PARA O VIÉS.' : `CAPTURE OU IMPORTE O ENCAIXE DO TAMANHO ${page}.`}</p>}
      </div>}
      <div className="industrial-sheet-image-actions">
        {page === 'todos' ? <><small>MONTAGEM AUTOMÁTICA: {sizes.length} TAMANHOS + RAPPORT</small><button type="button" onClick={onImportRapport}>IMPORTAR RAPPORT</button></> : page === 'rapport' ? <><button type="button" className="industrial-sheet-primary" onClick={onImportImage}>IMPORTAR RAPPORT</button><button type="button" onClick={onClearImage} disabled={!image || busy}>LIMPAR RAPPORT</button></> : <>
          <button type="button" className="industrial-sheet-primary" onClick={onCaptureImage}>CAPTURAR ENCAIXE ATUAL</button>
          <button type="button" onClick={onImportImage}>IMPORTAR PRINT</button>
          <button type="button" onClick={onClearImage} disabled={!image || busy}>LIMPAR IMAGEM</button>
        </>}
      </div>
    </div>
    <label className="industrial-sheet-field"><span>CORES:</span><textarea name="colors" value={fields.colors} placeholder="CLIQUE AQUI E DIGITE AS CORES DESTA FICHA" maxLength={1500} rows={2} onChange={event => onEdit('colors', event.target.value)} /></label>
    <label className="industrial-sheet-field"><span>OBSERVAÇÕES:</span><textarea name="observations" value={fields.observations} placeholder="CLIQUE AQUI E DIGITE AS OBSERVAÇÕES" maxLength={1500} rows={2} onChange={event => onEdit('observations', event.target.value)} /></label>
    <label className="industrial-sheet-designer"><span>DESENHISTA:</span><input name="designer" type="text" value={fields.designer} maxLength={200} onChange={event => onEdit('designer', event.target.value)} /></label>
    <div className="industrial-sheet-production">{INDUSTRIAL_PRODUCTION_GROUPS.map(choice => <SheetChoice key={choice.field} choice={choice} namespace={namespace} fields={fields} onEdit={onEdit} />)}</div>
    <p className="industrial-sheet-hint">TODOS OS CAMPOS BRANCOS DESTA FOLHA SÃO EDITÁVEIS DIRETAMENTE. A IMPRESSÃO MANTÉM O FORMATO DA FICHA A4.</p>
  </fieldset>;
}
