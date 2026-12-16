// Padrões do app (podem ser sobrescritos em Ajustes).
export const CONFIG = {
  metaMensal: 1800,
  mesesProjecao: 12,
  categoriasFixas: [
    'Imóvel', 'Moradia', 'Contas da casa', 'Educação', 'Assinaturas & Digitais',
    'Saúde & Bem-estar', 'Tarifas & Serviços financeiros', 'Débito automático (revisar)',
  ],
  categoriasVariaveis: [
    'Alimentação - Delivery', 'Alimentação - Restaurantes', 'Alimentação - Mercado',
    'Transporte', 'Transferências p/ pessoas', 'Compras', 'Lazer', 'Viagem', 'Outros (revisar)',
  ],
  // Método 50/30/20: o que é necessidade (o resto conta como desejo). O usuário pode mover categorias em Metas.
  baldes: {
    'Imóvel': 'necessidades', 'Moradia': 'necessidades', 'Contas da casa': 'necessidades', 'Educação': 'necessidades',
    'Saúde & Bem-estar': 'necessidades', 'Alimentação - Mercado': 'necessidades', 'Transporte': 'necessidades',
    'Tarifas & Serviços financeiros': 'necessidades', 'Débito automático (revisar)': 'necessidades',
  },
  alvos: { necessidades: 50, desejos: 30, futuro: 20 },
  mapaBanco: {
    'Restaurante / Lanchonete / Bar': 'Alimentação - Restaurantes',
    'Supermercados / Mercearia / Padarias / Lojas de Conveniência': 'Alimentação - Mercado',
    'Transporte': 'Transporte',
    'Departamento / Desconto': 'Compras',
    'Especialidade varejo': 'Compras',
    'Empresa para empresa': 'Compras',
    'Serviços Profissionais': 'Serviços',
    'Entretenimento': 'Lazer',
    'TV por assinatura / Serviços de rádio': 'Assinaturas & Digitais',
    'Educacional': 'Educação',
    'Casa / Escritório Mobiliário': 'Casa & Decoração',
    'Assistência médica e odontológica': 'Saúde & Bem-estar',
    'Associação': 'Saúde & Bem-estar',
  },
  tipos: ['Receita', 'Despesa', 'Transferência interna', 'Investimento', 'Pagamento de fatura'],
  // Tipos que entram nas somas de receita/despesa
  cdiPadrao: 14.0, // % a.a. — valor inicial de exemplo; edite na aba Investimentos
  irPadrao: 15, // % de IR sobre o rendimento (CDB/RDB acima de 2 anos)
  ipcaPadrao: 4.5, // % a.a. — valor inicial de exemplo; edite na aba Investir
  perfilPadrao: 'moderado', // conservador | moderado | arrojado
  pctReservaPadrao: 70, // % do aporte para a reserva enquanto ela não estiver completa
};
