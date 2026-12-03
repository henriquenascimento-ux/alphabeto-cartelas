import React from 'react';
import { ImagePlus, Plus, Trash2, X, Palette as PaletteIcon } from 'lucide-react';
import { changeFluxoColorParts, removeFluxoColorPart, type FluxoFicha, type FluxoFields } from '../utils/fluxoFicha';
import { fluxoMeasurementSizes } from '../utils/fluxoFichaPdf';
import { FLUXO_FIELD_CHOICES, type FluxoColorTarget } from '../utils/fluxoFichaChoices';

export type FluxoSheetTab = 'ficha' | 'fotos' | 'complementos';
export type FluxoImageTarget = { kind: 'drawing'; side: 'front' | 'back' } | { kind: 'photo'; index: number };
interface Props {
  project: FluxoFicha; tab: FluxoSheetTab; photoPage: number; busy: boolean;
  presentation?: 'paper' | 'form'; readOnly?: boolean;
  onChange: (project: FluxoFicha) => void;
  onRequestImage: (target: FluxoImageTarget) => void;
  onRemoveImage: (target: FluxoImageTarget) => void;
  onRequestColor?: (target: FluxoColorTarget) => void;
}
const FIELD_LABELS: Record<keyof FluxoFields, string> = {
  reference: 'Referência', relatedReference: 'Referência relacionada', description: 'Descrição do Modelo', section: 'Seção',
  grade: 'Grade', sizes: 'Tamanho', collection: 'Coleção', suggestedPrice: 'Preço Sugerido', preCostPrice: 'Preço Pré Custo',
  finalPrice: 'Preço Final', coordinate: 'Coordenado', map: 'Mapa', fabric: 'Tecido', stylist: 'Estilista', designer: 'Desenhista',
  patternMaker: 'Modelista', pilotMaker: 'Pilotista', construction: 'Descrição/Aviamento', artwork: 'Desenho', theme: 'Tema',
  backgroundColor1: 'Cores de Fundo 1', backgroundColor2: 'Cores de Fundo 2', category: 'Categoria',
};
export function FluxoFichaSheet({ project, tab, photoPage, busy, presentation = 'paper', readOnly = false, onChange, onRequestImage, onRemoveImage, onRequestColor }: Props) {
  const f = project.fields;
  const editField = (key: keyof FluxoFields, value: string) => onChange({ ...project, fields: { ...f, [key]: value } });
  const field = (key: keyof FluxoFields, stacked = false) => {
    const options = FLUXO_FIELD_CHOICES[key];
    return <label key={key} className={`fluxo-field ${stacked || presentation === 'form' ? 'is-stacked' : ''}`}><strong>{FIELD_LABELS[key]}:</strong>{readOnly
      ? <span className="fluxo-field-value">{f[key] || '—'}</span>
      : options ? <select name={key} aria-label={FIELD_LABELS[key]} value={f[key]} onChange={event => editField(key, event.target.value)}>
        <option value="">Selecionar</option>
        {f[key] && !options.includes(f[key]) && <option value={f[key]}>{f[key]} (atual)</option>}
        {options.map(value => <option value={value} key={value}>{value}</option>)}
      </select> : <input name={key} aria-label={FIELD_LABELS[key]} value={f[key]} maxLength={['reference', 'relatedReference'].includes(key) ? 80 : 400} placeholder={key === 'reference' ? 'Digite a referência' : 'Preencher'} onChange={event => editField(key, event.target.value)} />}</label>;
  };
  const note = (key: 'construction' | 'artwork') => <label className="fluxo-note"><strong>{FIELD_LABELS[key]}:</strong>{readOnly ? <p className="fluxo-preview-text">{f[key] || '—'}</p> : <textarea name={key} aria-label={FIELD_LABELS[key]} value={f[key]} rows={Math.max(4, Math.min(20, f[key].split('\n').length + 1))} maxLength={12000} placeholder={key === 'construction' ? 'Descreva a modelagem, costuras, acabamentos, etiquetas e todos os aviamentos da peça.' : 'Descreva silk, sublimação, bordado, cores, posição e técnica de aplicação.'} onChange={event => editField(key, event.target.value)} />}</label>;
  const imageSlot = (src: string | null, title: string, target: FluxoImageTarget, aria: string) => <div className="fluxo-image-slot">
    {src ? <img src={src} alt={title} /> : <span className="fluxo-image-placeholder"><ImagePlus /><b>{title}</b><span>{readOnly ? 'Sem imagem' : 'Adicionar desenho ou imagem'}</span></span>}
    {!readOnly && <div className="fluxo-image-controls"><button type="button" aria-label={aria} onClick={() => onRequestImage(target)}><ImagePlus />{src ? 'Trocar imagem' : 'Importar imagem'}</button>{src && <button type="button" aria-label={`Remover ${title.toLowerCase()}`} onClick={() => onRemoveImage(target)}><X /></button>}</div>}
  </div>;
  const classification = <div className="fluxo-classification">{(['theme', 'backgroundColor1', 'backgroundColor2', 'category'] as const).map(key => field(key, true))}</div>;
  const editCell = (value: string, label: string, onEdit: (value: string) => void, limit = 240) => readOnly ? <span className="fluxo-field-value">{value || '—'}</span> : <input aria-label={label} value={value} maxLength={limit} placeholder="—" onChange={event => onEdit(event.target.value)} />;
  const colors = <div className="fluxo-colors">
    <div className="fluxo-table-scroll"><table style={presentation === 'form' ? { minWidth: 142 + project.colorParts.length * 140 } : undefined}><thead><tr><th>Cores</th><th>Qtd</th>{project.colorParts.map((part, index) => <th key={index}><div>{editCell(part, `Componente ${index + 1}`, value => { const parts = [...project.colorParts]; parts[index] = value; onChange(changeFluxoColorParts(project, parts)); }, 80)}{!readOnly && project.colorParts.length > 1 && <button type="button" aria-label={`Remover componente ${index + 1}`} onClick={() => onChange(removeFluxoColorPart(project, index))}><X /></button>}</div></th>)}{!readOnly && <th className="fluxo-delete-column" />}</tr></thead>
      <tbody>{project.colors.map((color, row) => <tr key={row}><td>{editCell(color.color, `Cor ${row + 1}`, value => { const colors = structuredClone(project.colors); colors[row].color = value; onChange({ ...project, colors }); }, 120)}</td><td>{editCell(color.quantity, `Quantidade cor ${row + 1}`, value => { const colors = structuredClone(project.colors); colors[row].quantity = value; onChange({ ...project, colors }); }, 40)}</td>{color.values.map((value, col) => <td key={col}><div className="fluxo-color-cell">{editCell(value, `Cor ${row + 1} componente ${col + 1}`, next => { const colors = structuredClone(project.colors); colors[row].values[col] = next; onChange({ ...project, colors }); })}{!readOnly && onRequestColor && <button type="button" className="fluxo-catalog-color-trigger" aria-label={`Escolher cor da cartela para ${project.colorParts[col]} (cor ${row + 1})`} onClick={() => onRequestColor({ row, part: col })}><PaletteIcon /> Escolher da cartela</button>}</div></td>)}{!readOnly && <td><button type="button" aria-label={`Remover cor ${row + 1}`} onClick={() => onChange({ ...project, colors: project.colors.filter((_, index) => index !== row) })}><X /></button></td>}</tr>)}</tbody></table></div>
    {!readOnly && <div className="fluxo-inline-actions"><button type="button" disabled={project.colors.length >= 30} onClick={() => onChange({ ...project, colors: [...project.colors, { color: '', quantity: '', values: project.colorParts.map(() => '') }] })}><Plus /> Cor</button><button type="button" disabled={project.colorParts.length >= 6} onClick={() => onChange(changeFluxoColorParts(project, [...project.colorParts, 'Novo componente']))}><Plus /> Componente</button></div>}
  </div>;

  return <fieldset disabled={busy} className={presentation === 'form' ? 'fluxo-editor-form' : 'fluxo-paper'} aria-label={presentation === 'form' ? 'Editar dados da ficha' : 'Ficha completa da referência'}>
    {presentation === 'form' ? <h2 className="fluxo-form-heading">Dados da Ficha <small>{tab === 'ficha' ? 'Ficha da peça' : tab === 'fotos' ? 'Fotos e classificação' : 'Materiais e medidas'}</small></h2> : <div className="fluxo-paper-header"><img src="/assets/fluxo-ficha/logo.png" alt="Alphabeto" /><p><b>Ficha:</b> 1-Ficha Estilo — {f.reference || 'Nova referência'}</p><small>{tab === 'ficha' ? 'Ficha da peça' : tab === 'fotos' ? `Fotos · ${photoPage + 1}` : 'Materiais e medidas'}</small></div>}
    {tab === 'ficha' && <>
      <div className="fluxo-info-grid">
        {field('section')}
        <div className="fluxo-grade-row">{field('grade')}<div className="fluxo-size-cell">{field('sizes')}</div>{field('collection')}</div>
        <div className="fluxo-price-row">{(['suggestedPrice', 'preCostPrice', 'finalPrice', 'coordinate', 'map'] as const).map(key => field(key, true))}</div>
        <div className="fluxo-reference-row">{field('reference')}{field('relatedReference')}</div>
        {field('description')}
      </div>
      {presentation === 'form' && <h3>TECIDO E CORES</h3>}
      <div className="fluxo-fabric-row">{field('fabric')}</div>
      {colors}
      {presentation === 'form' && <h3>RESPONSÁVEIS</h3>}
      <div className="fluxo-people-row">{(['stylist', 'designer', 'patternMaker', 'pilotMaker'] as const).map(key => field(key))}</div>
      {!readOnly && <div className="fluxo-drawing-options"><label>Desenho técnico <select aria-label="Disposição do desenho técnico" value={project.drawings.layout} onChange={event => onChange({ ...project, drawings: { ...project.drawings, layout: event.target.value as 'two' | 'full' } })}><option value="two">Frente e costas</option><option value="full">Desenho único / conjunto</option></select></label></div>}
      <div className={`fluxo-drawings ${project.drawings.layout === 'full' ? 'is-full' : ''}`}>
        {imageSlot(project.drawings.front, project.drawings.layout === 'full' ? 'Desenho técnico' : 'Frente', { kind: 'drawing', side: 'front' }, 'Importar desenho da frente')}
        {project.drawings.layout === 'two' && imageSlot(project.drawings.back, 'Costas', { kind: 'drawing', side: 'back' }, 'Importar desenho das costas')}
      </div>
      {note('construction')}{note('artwork')}
    </>}
    {tab === 'fotos' && <>
      <div className="fluxo-photo-grid">{Array.from({ length: 4 }, (_, offset) => {
        const index = photoPage * 4 + offset; const photo = project.photos[index];
        if (!photo) return <div key={index} className="fluxo-empty-photo">{!readOnly && <button type="button" disabled={project.photos.length >= 40} onClick={() => onChange({ ...project, photos: [...project.photos, { src: null, caption: '' }] })}><Plus /><span>Adicionar foto de referência</span></button>}</div>;
        return <div className="fluxo-photo" key={index}>{imageSlot(photo.src, `Foto ${index + 1}`, { kind: 'photo', index }, `Importar foto ${index + 1}`)}{readOnly ? <p className="fluxo-preview-caption">{photo.caption}</p> : <><textarea rows={2} maxLength={400} aria-label={`Legenda da foto ${index + 1}`} value={photo.caption} placeholder="Legenda / orientação desta referência" onChange={event => { const photos = [...project.photos]; photos[index] = { ...photo, caption: event.target.value }; onChange({ ...project, photos }); }} /><button type="button" className="fluxo-photo-remove" aria-label={`Excluir foto ${index + 1}`} onClick={() => onChange({ ...project, photos: project.photos.filter((_, i) => i !== index) })}><Trash2 /></button></>}</div>;
      })}</div>
      {classification}
    </>}
    {tab === 'complementos' && <>
      <h2>Materiais e aviamentos</h2><p className="fluxo-paper-help">Registre cada item usado na peça. Esta tabela entra no PDF quando preenchida.</p>
      <div className="fluxo-table-scroll"><table className="fluxo-material-table"><thead><tr>{['Item', 'Código', 'Cor', 'Qtd', 'Unidade', 'Aplicação'].map(label => <th key={label}>{label}</th>)}{!readOnly && <th />}</tr></thead><tbody>{project.materials.map((row, index) => <tr key={index}>{(['item', 'code', 'color', 'quantity', 'unit', 'placement'] as const).map(key => <td key={key}>{editCell(row[key], `Material ${index + 1} ${key}`, value => { const materials = [...project.materials]; materials[index] = { ...row, [key]: value }; onChange({ ...project, materials }); }, ['quantity', 'unit'].includes(key) ? 40 : key === 'code' ? 80 : key === 'color' ? 120 : 240)}</td>)}{!readOnly && <td><button type="button" aria-label={`Excluir material ${index + 1}`} onClick={() => onChange({ ...project, materials: project.materials.filter((_, i) => i !== index) })}><X /></button></td>}</tr>)}</tbody></table></div>
      {!readOnly && <div className="fluxo-inline-actions"><button type="button" disabled={project.materials.length >= 80} onClick={() => onChange({ ...project, materials: [...project.materials, { item: '', code: '', color: '', quantity: '', unit: '', placement: '' }] })}><Plus /> Material / aviamento</button></div>}
      <h2>Tabela de medidas (cm)</h2><p className="fluxo-paper-help">Tamanhos definidos na ficha: {f.sizes}. Valores de outros tamanhos preenchidos também são preservados.</p>
      <div className="fluxo-table-scroll"><table className="fluxo-measure-table"><thead><tr><th>Ponto de medida</th><th>Tolerância</th>{fluxoMeasurementSizes(project).map(size => <th key={size}>{size}</th>)}{!readOnly && <th />}</tr></thead><tbody>{project.measurements.map((row, index) => <tr key={index}><td>{editCell(row.point, `Ponto de medida ${index + 1}`, value => { const measurements = [...project.measurements]; measurements[index] = { ...row, point: value }; onChange({ ...project, measurements }); })}</td><td>{editCell(row.tolerance, `Tolerância ${index + 1}`, value => { const measurements = [...project.measurements]; measurements[index] = { ...row, tolerance: value }; onChange({ ...project, measurements }); }, 40)}</td>{fluxoMeasurementSizes(project).map(size => <td key={size}>{editCell(row.values[size] || '', `Medida ${index + 1} tamanho ${size}`, value => { const measurements = [...project.measurements]; measurements[index] = { ...row, values: { ...row.values, [size]: value } }; onChange({ ...project, measurements }); }, 40)}</td>)}{!readOnly && <td><button type="button" aria-label={`Excluir medida ${index + 1}`} onClick={() => onChange({ ...project, measurements: project.measurements.filter((_, i) => i !== index) })}><X /></button></td>}</tr>)}</tbody></table></div>
      {!readOnly && <div className="fluxo-inline-actions"><button type="button" disabled={project.measurements.length >= 80} onClick={() => onChange({ ...project, measurements: [...project.measurements, { point: '', tolerance: '', values: {} }] })}><Plus /> Ponto de medida</button></div>}
      <label className="fluxo-note"><strong>Observações de produção:</strong>{readOnly ? <p className="fluxo-preview-text">{project.productionNotes || '—'}</p> : <textarea aria-label="Observações de produção" maxLength={12000} rows={5} value={project.productionNotes} placeholder="Instruções de montagem, costura, acabamento ou revisão da peça." onChange={event => onChange({ ...project, productionNotes: event.target.value })} />}</label>
      {classification}
    </>}
  </fieldset>;
}
