import * as XLSX from 'xlsx';
import { ReferenceItem, SectorConfig, MovementRecord, SectorId } from '../types';

export interface SectorMovementSummary {
  entradas: number;
  saidas: number;
  cancelados: number;
}

export interface CollectionSummaryRow {
  collectionId: string;
  collectionName: string;
  totalPlanejado: number | null; // null represents absence of planned data (displays '—')
  totalModelos: number;
  totalEmDesenvolvimento: number;
  totalConcluido: number;
  totalCancelado: number;
  sectorData: Record<string, SectorMovementSummary>;
}

export interface ReferenceSectorDetail {
  entradas: string[]; // List of timestamps
  saidas: string[];   // List of timestamps
  cancelados: string[]; // List of timestamps
}

export interface ReferenceDetailRow {
  referenceId: string;
  refCode: string;
  descComercial: string;
  collectionId: string;
  status: string;
  isConcluido: boolean;
  isCancelado: boolean;
  isEmDesenvolvimento: boolean;
  sectorData: Record<string, ReferenceSectorDetail>;
}

export interface ReportAggregationResult {
  collections: CollectionSummaryRow[];
  detailsByCollection: Record<string, ReferenceDetailRow[]>;
}

/**
 * Normaliza string para comparação sem acentos, espaços extras ou case.
 */
export function normalizeText(text?: string | null): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Mapeia um MovementRecord para o SectorId correspondente dentre a lista de setores ativos.
 */
export function matchMovementToSectorId(
  mov: MovementRecord,
  sectors: SectorConfig[]
): SectorId | null {
  // 1. Se existir fase que bata diretamente com sector.id
  if (mov.fase) {
    const direct = sectors.find((s) => s.id === mov.fase);
    if (direct) return direct.id;
  }

  // 2. Normalizar strings de etapa e subetapa
  const normEtapa = normalizeText(mov.etapa);
  const normSubetapa = normalizeText(mov.subetapa);

  // 3. Procurar por correspondência exata em subetapa
  if (normSubetapa) {
    const bySubetapa = sectors.find((s) => {
      const normName = normalizeText(s.name);
      return normName === normSubetapa || s.id === normSubetapa;
    });
    if (bySubetapa) return bySubetapa.id;
  }

  // 4. Procurar por correspondência exata em etapa
  if (normEtapa) {
    const byEtapa = sectors.find((s) => {
      const normName = normalizeText(s.name);
      return normName === normEtapa || s.id === normEtapa;
    });
    if (byEtapa) return byEtapa.id;
  }

  // 5. Verificar se a mensagem ou subetapa cita "para <nome do setor>" ou "de <nome do setor>"
  const fullText = `${normEtapa} ${normSubetapa} ${normalizeText(mov.mensagem)}`;
  for (const s of sectors) {
    const normName = normalizeText(s.name);
    if (normName.length > 3 && fullText.includes(normName)) {
      return s.id;
    }
  }

  return null;
}

/**
 * Agrega os dados reais do ALPHAFLUX por coleção e referências com base nos setores selecionados.
 */
export function generateReportData(
  items: ReferenceItem[],
  movements: MovementRecord[],
  sectors: SectorConfig[],
  selectedCollectionNames: string[],
  selectedSectorIds: SectorId[]
): ReportAggregationResult {
  const selectedSectorSet = new Set(selectedSectorIds);
  const selectedCollectionSet = new Set(selectedCollectionNames);

  // 1. Indexar movements por referenceId de forma eficiente
  const movementsByRef = new Map<string, MovementRecord[]>();
  for (const mov of movements) {
    const list = movementsByRef.get(mov.referenceId);
    if (list) {
      list.push(mov);
    } else {
      movementsByRef.set(mov.referenceId, [mov]);
    }
  }

  // 2. Filtrar referências pelas coleções selecionadas
  const filteredItems = items.filter((it) => {
    const colName = it.colecao || 'Coleção Geral';
    return selectedCollectionSet.has(colName);
  });

  // 3. Agrupar referências por coleção
  const itemsByCollection = new Map<string, ReferenceItem[]>();
  for (const it of filteredItems) {
    const colName = it.colecao || 'Coleção Geral';
    const list = itemsByCollection.get(colName);
    if (list) {
      list.push(it);
    } else {
      itemsByCollection.set(colName, [it]);
    }
  }

  const collectionsResult: CollectionSummaryRow[] = [];
  const detailsByCollection: Record<string, ReferenceDetailRow[]> = {};

  // 4. Processar cada coleção selecionada
  for (const colName of selectedCollectionNames) {
    const colItems = itemsByCollection.get(colName) || [];

    // Inicializar agregador de setores para o resumo da coleção
    const colSectorData: Record<string, SectorMovementSummary> = {};
    for (const secId of selectedSectorIds) {
      colSectorData[secId] = { entradas: 0, saidas: 0, cancelados: 0 };
    }

    let totalConcluido = 0;
    let totalCancelado = 0;
    const detailRows: ReferenceDetailRow[] = [];

    for (const item of colItems) {
      // Determinar estado de conclusão / cancelamento da referência
      const isConcluido =
        item.currentSector === 'concluido' ||
        (item.currentStatus as string) === 'APROVADO' ||
        normalizeText(item.currentStatus as string) === 'concluido';

      const isCancelado =
        (item.currentStatus as string) === 'CANCELADO' ||
        normalizeText(item.currentStatus as string) === 'cancelado';

      if (isConcluido) totalConcluido++;
      if (isCancelado) totalCancelado++;

      // Mapear histórico da referência por setor selecionado
      const itemSectorData: Record<string, ReferenceSectorDetail> = {};
      for (const secId of selectedSectorIds) {
        itemSectorData[secId] = { entradas: [], saidas: [], cancelados: [] };
      }

      const itemMovs = movementsByRef.get(item.id) || [];

      // 4.1 Processar movimentações históricas
      for (const mov of itemMovs) {
        const secId = matchMovementToSectorId(mov, sectors);
        if (secId && selectedSectorSet.has(secId)) {
          // Entrada
          if (mov.dtEntrada && mov.dtEntrada !== '—') {
            itemSectorData[secId].entradas.push(mov.dtEntrada);
          }

          // Saída
          if (mov.dtSaida && mov.dtSaida !== '—') {
            itemSectorData[secId].saidas.push(mov.dtSaida);
          }

          // Cancelado no setor
          if (
            mov.status === 'CANCELADO' ||
            normalizeText(mov.mensagem).includes('cancelad') ||
            normalizeText(mov.subetapa).includes('cancelad')
          ) {
            itemSectorData[secId].cancelados.push(mov.dtSaida || mov.dtEntrada || 'Cancelado');
          }
        }
      }

      // 4.2 Adicionar estado atual do card se estiver no setor selecionado e ainda não registrado
      if (selectedSectorSet.has(item.currentSector)) {
        const currSecDetail = itemSectorData[item.currentSector];
        if (!currSecDetail.entradas.includes(item.dataEntradaEtapa || 'Em processo')) {
          const dt = item.dataEntradaEtapa || 'Em processo';
          currSecDetail.entradas.push(dt);
        }
        if (isCancelado && currSecDetail.cancelados.length === 0) {
          currSecDetail.cancelados.push(item.dataEntradaEtapa || 'Cancelado');
        }
      }

      // 4.3 Se o card estiver cancelado em qualquer setor, registrar cancelado onde o card parou
      if (isCancelado && selectedSectorSet.has(item.currentSector)) {
        if (itemSectorData[item.currentSector].cancelados.length === 0) {
          itemSectorData[item.currentSector].cancelados.push('Cancelado');
        }
      }

      // 4.4 Atualizar contagens agregadas da coleção (contar número de referências com eventos)
      for (const secId of selectedSectorIds) {
        const secDetail = itemSectorData[secId];
        if (secDetail.entradas.length > 0) {
          colSectorData[secId].entradas += 1;
        }
        if (secDetail.saidas.length > 0) {
          colSectorData[secId].saidas += 1;
        }
        if (secDetail.cancelados.length > 0) {
          colSectorData[secId].cancelados += 1;
        }
      }

      detailRows.push({
        referenceId: item.id,
        refCode: item.ref,
        descComercial: item.descComercial,
        collectionId: colName,
        status: item.currentStatus || 'MOVIMENTACAO',
        isConcluido,
        isCancelado,
        isEmDesenvolvimento: !isConcluido && !isCancelado,
        sectorData: itemSectorData,
      });
    }

    const totalModelos = colItems.length;
    const totalEmDesenvolvimento = Math.max(0, totalModelos - totalConcluido - totalCancelado);

    collectionsResult.push({
      collectionId: colName,
      collectionName: colName,
      totalPlanejado: null, // Como auditado, não existe campo inventado de metas -> exibe '—'
      totalModelos,
      totalEmDesenvolvimento,
      totalConcluido,
      totalCancelado,
      sectorData: colSectorData,
    });

    detailsByCollection[colName] = detailRows;
  }

  return {
    collections: collectionsResult,
    detailsByCollection,
  };
}

/**
 * Formata timestamp atual no padrão exigido: DDMMAAAA_HHMMSS
 */
export function formatReportTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const d = pad(date.getDate());
  const m = pad(date.getMonth() + 1);
  const y = date.getFullYear();
  const hr = pad(date.getHours());
  const min = pad(date.getMinutes());
  const sec = pad(date.getSeconds());
  return `${d}${m}${y}_${hr}${min}${sec}`;
}

/**
 * Gera e dispara o download do arquivo .xlsx oficial com cabeçalho de dois níveis.
 */
export function exportReportToExcel({
  reportData,
  selectedSectors,
  isDetailed,
}: {
  reportData: ReportAggregationResult;
  selectedSectors: SectorConfig[];
  isDetailed: boolean;
}): void {
  const wb = XLSX.utils.book_new();

  // 1. Construção da Matriz de Células (aoa: Array of Arrays)
  const aoa: (string | number | null)[][] = [];

  // Linha 1 do Cabeçalho (Nível 1)
  const headerRow1: (string | number | null)[] = [
    'Coleção',
    'Total Planejado',
    'Total Modelos',
    'Total Em Desenvolvimento',
    'Total Concluído',
    'Total Cancelado',
  ];

  // Adiciona as colunas de etapas no nível 1 (Nome da etapa repetido 3 vezes para permitir o merge)
  for (const sector of selectedSectors) {
    headerRow1.push(sector.name, '', '');
  }
  aoa.push(headerRow1);

  // Linha 2 do Cabeçalho (Nível 2)
  const headerRow2: (string | number | null)[] = [
    '',
    '',
    '',
    '',
    '',
    '',
  ];

  // Adiciona sub-colunas para cada etapa
  for (let i = 0; i < selectedSectors.length; i++) {
    headerRow2.push('Entrada', 'Saída', 'Cancelado');
  }
  aoa.push(headerRow2);

  // 2. Preenchimento dos dados
  for (const col of reportData.collections) {
    // Linha Resumo da Coleção
    const colSummaryRow: (string | number | null)[] = [
      col.collectionName,
      col.totalPlanejado !== null ? col.totalPlanejado : '—',
      col.totalModelos,
      col.totalEmDesenvolvimento,
      col.totalConcluido,
      col.totalCancelado,
    ];

    for (const sec of selectedSectors) {
      const secData = col.sectorData[sec.id] || { entradas: 0, saidas: 0, cancelados: 0 };
      colSummaryRow.push(secData.entradas, secData.saidas, secData.cancelados);
    }
    aoa.push(colSummaryRow);

    // Se estiver em modo detalhado, insere as referências da coleção logo abaixo
    if (isDetailed) {
      const details = reportData.detailsByCollection[col.collectionName] || [];
      for (const item of details) {
        const itemRow: (string | number | null)[] = [
          `  ↳ ${item.refCode} - ${item.descComercial}`,
          '—', // Total Planejado
          1,   // Total Modelos
          item.isEmDesenvolvimento ? 1 : 0,
          item.isConcluido ? 1 : 0,
          item.isCancelado ? 1 : 0,
        ];

        for (const sec of selectedSectors) {
          const itemSec = item.sectorData[sec.id];
          const strEntrada = itemSec?.entradas.length ? itemSec.entradas.join(' | ') : '—';
          const strSaida = itemSec?.saidas.length ? itemSec.saidas.join(' | ') : '—';
          const strCancel = itemSec?.cancelados.length ? itemSec.cancelados.join(' | ') : '—';
          itemRow.push(strEntrada, strSaida, strCancel);
        }
        aoa.push(itemRow);
      }
    }
  }

  // 3. Criação da Planilha
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // 4. Configuração das Mesclagens (Merges)
  const merges: XLSX.Range[] = [
    // Mesclar verticalmente as 6 primeiras colunas (Linha 0 e Linha 1)
    { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } }, // Coleção
    { s: { r: 0, c: 1 }, e: { r: 1, c: 1 } }, // Total Planejado
    { s: { r: 0, c: 2 }, e: { r: 1, c: 2 } }, // Total Modelos
    { s: { r: 0, c: 3 }, e: { r: 1, c: 3 } }, // Total Em Desenvolvimento
    { s: { r: 0, c: 4 }, e: { r: 1, c: 4 } }, // Total Concluído
    { s: { r: 0, c: 5 }, e: { r: 1, c: 5 } }, // Total Cancelado
  ];

  // Mesclar horizontalmente cada etapa sobre 3 colunas (Entrada, Saída, Cancelado)
  let currentCol = 6;
  for (let i = 0; i < selectedSectors.length; i++) {
    merges.push({
      s: { r: 0, c: currentCol },
      e: { r: 0, c: currentCol + 2 },
    });
    currentCol += 3;
  }

  ws['!merges'] = merges;

  // 5. Larguras de colunas calculadas para visualização perfeita
  const colWidths: { wch: number }[] = [
    { wch: isDetailed ? 36 : 28 }, // Coleção / Referência
    { wch: 16 }, // Total Planejado
    { wch: 14 }, // Total Modelos
    { wch: 22 }, // Total Em Desenvolvimento
    { wch: 16 }, // Total Concluído
    { wch: 16 }, // Total Cancelado
  ];

  for (let i = 0; i < selectedSectors.length; i++) {
    colWidths.push(
      { wch: isDetailed ? 20 : 12 }, // Entrada
      { wch: isDetailed ? 20 : 12 }, // Saída
      { wch: isDetailed ? 20 : 12 }  // Cancelado
    );
  }
  ws['!cols'] = colWidths;

  // 6. Adicionar planilha ao Workbook
  const sheetName = isDetailed ? 'Colecao_Realizado_Detalhado' : 'Colecao_Planejado_Realizado';
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  // 7. Nome do arquivo oficial especificado
  const timestampStr = formatReportTimestamp();
  const filename = isDetailed
    ? `colecao_planejado_realizado_detalhado_${timestampStr}.xlsx`
    : `colecao_planejado_realizado_${timestampStr}.xlsx`;

  // 8. Salvar arquivo
  XLSX.writeFile(wb, filename);
}
