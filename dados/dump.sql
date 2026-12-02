--
-- PostgreSQL database dump
--

\restrict gowgarage

-- Dumped from database version 17.12 (Debian 17.12-1.pgdg13+1)
-- Dumped by pg_dump version 17.12 (Debian 17.12-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: servicos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.servicos (
    id integer NOT NULL,
    nome text,
    descricao text,
    categoria text,
    tempo_estimado_min integer,
    valor numeric(12,2),
    ativo boolean DEFAULT true
);


--
-- Name: TABLE servicos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.servicos IS 'Catálogo de mão de obra da oficina (valores ilustrativos)';


--
-- Name: COLUMN servicos.valor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.servicos.valor IS 'Valor da mão de obra em R$ (sem peças)';


--
-- Name: servicos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.servicos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: servicos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.servicos_id_seq OWNED BY public.servicos.id;


--
-- Name: servicos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicos ALTER COLUMN id SET DEFAULT nextval('public.servicos_id_seq'::regclass);


--
-- Data for Name: servicos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.servicos (id, nome, descricao, categoria, tempo_estimado_min, valor, ativo) FROM stdin;
1	Troca de óleo e filtro de óleo	Drenagem do óleo, troca do filtro e abastecimento conforme especificação do fabricante.	Revisão	30	60.00	t
2	Revisão básica (10 mil km)	Troca de óleo e filtros, checagem de fluidos, freios, suspensão, pneus e iluminação.	Revisão	90	180.00	t
3	Revisão completa (40 mil km)	Revisão básica + velas, filtro de combustível, filtro de cabine e inspeção detalhada.	Revisão	180	380.00	t
4	Troca de filtro de ar do motor	Substituição do elemento filtrante de ar do motor.	Revisão	15	30.00	t
5	Troca de filtro de ar-condicionado (cabine)	Substituição do filtro de cabine.	Revisão	20	40.00	t
6	Troca de filtro de combustível	Substituição do filtro de combustível com despressurização da linha.	Revisão	30	60.00	t
7	Inspeção pré-viagem (checklist)	Checklist de 40 itens: fluidos, freios, pneus, iluminação, palhetas e bateria.	Revisão	45	90.00	t
8	Troca de velas de ignição	Substituição do jogo de velas (motores 3 ou 4 cilindros).	Motor	40	90.00	t
9	Troca de cabos de vela	Substituição do jogo de cabos de ignição.	Motor	20	45.00	t
10	Troca de bobina de ignição	Substituição da bobina (inclui teste de falha de ignição).	Motor	30	70.00	t
11	Troca de correia dentada + tensor	Substituição do kit de distribuição com sincronismo do motor.	Motor	180	380.00	t
12	Troca de correia dentada + tensor + bomba d'água	Kit de distribuição completo com bomba d'água e reabastecimento do arrefecimento.	Motor	240	480.00	t
13	Troca de correia do alternador (poly-V)	Substituição da correia de acessórios e verificação do tensionador.	Motor	40	80.00	t
14	Troca da junta da tampa de válvulas	Substituição da junta para eliminar vazamento de óleo.	Motor	60	120.00	t
15	Troca da junta do cárter	Remoção do cárter, limpeza e substituição da junta/vedação.	Motor	120	220.00	t
16	Troca do cárter	Substituição do cárter danificado (batida) com nova junta e troca de óleo.	Motor	150	260.00	t
17	Troca da junta do cabeçote	Remoção do cabeçote, verificação de planicidade e troca da junta (sem retífica).	Motor	480	1200.00	t
18	Troca de coxins do motor	Substituição dos coxins do motor/câmbio.	Motor	90	180.00	t
19	Teste de compressão dos cilindros	Medição da compressão de cada cilindro para avaliar anéis e válvulas.	Motor	60	150.00	t
20	Regulagem de carburador	Regulagem de marcha lenta e mistura em motores carburados.	Motor	60	120.00	f
21	Diagnóstico eletrônico (scanner)	Leitura e apagamento de códigos de falha, análise de parâmetros em tempo real.	Injeção eletrônica	40	120.00	t
22	Limpeza de bicos injetores (ultrassom)	Remoção dos bicos, limpeza por ultrassom e teste de vazão/estanqueidade.	Injeção eletrônica	120	220.00	t
23	Limpeza do TBI (corpo de borboleta)	Limpeza do corpo de borboleta e reaprendizado da marcha lenta.	Injeção eletrônica	40	90.00	t
24	Troca da bomba de combustível	Substituição do refil/bomba no tanque e teste de pressão.	Injeção eletrônica	90	160.00	t
25	Troca de sonda lambda	Substituição do sensor de oxigênio e verificação de falhas.	Injeção eletrônica	40	90.00	t
26	Troca de bomba d'água	Substituição da bomba d'água com sangria do sistema (motores sem correia dentada).	Arrefecimento	120	240.00	t
27	Troca de válvula termostática	Substituição da válvula e sangria do sistema de arrefecimento.	Arrefecimento	60	120.00	t
28	Limpeza do sistema de arrefecimento + troca de aditivo	Lavagem do sistema, troca do fluido de arrefecimento e sangria.	Arrefecimento	60	150.00	t
29	Troca de radiador	Substituição do radiador com reabastecimento de aditivo.	Arrefecimento	120	220.00	t
30	Higienização do ar-condicionado	Aplicação de higienizador no evaporador e dutos + troca do filtro de cabine.	Ar-condicionado	40	100.00	t
31	Recarga de gás do ar-condicionado	Vácuo, teste de vazamento e recarga de gás R-134a com óleo.	Ar-condicionado	60	220.00	t
32	Diagnóstico do ar-condicionado	Verificação de pressões, compressor, ventilador e vazamentos.	Ar-condicionado	45	100.00	t
33	Troca de pastilhas de freio dianteiras	Substituição das pastilhas e verificação dos discos.	Freios	60	100.00	t
34	Troca de discos e pastilhas dianteiros	Substituição de discos e pastilhas do eixo dianteiro.	Freios	90	170.00	t
35	Troca de lonas/sapatas traseiras	Substituição das sapatas e regulagem do freio a tambor.	Freios	90	140.00	t
36	Sangria e troca do fluido de freio	Substituição completa do fluido DOT 4 com sangria das 4 rodas.	Freios	45	100.00	t
37	Retífica de discos de freio (par)	Usinagem dos discos para eliminar empenamento/trepidação.	Freios	60	120.00	t
38	Troca de amortecedores dianteiros (par)	Substituição dos amortecedores com kit batente/coifa.	Suspensão e direção	120	220.00	t
39	Troca de amortecedores traseiros (par)	Substituição dos amortecedores traseiros.	Suspensão e direção	90	160.00	t
40	Revisão de suspensão	Inspeção de pivôs, buchas, terminais, bieletas e amortecedores.	Suspensão e direção	40	80.00	t
41	Troca de pivô de suspensão	Substituição do pivô (lado) com verificação de folgas.	Suspensão e direção	60	100.00	t
42	Troca de bandeja dianteira	Substituição da bandeja (lado), recomenda-se alinhamento.	Suspensão e direção	90	140.00	t
43	Troca de terminal de direção	Substituição do terminal (lado), recomenda-se alinhamento.	Suspensão e direção	45	80.00	t
44	Troca de bieletas	Substituição das bieletas da barra estabilizadora (par).	Suspensão e direção	45	80.00	t
45	Troca de rolamento de roda	Substituição do rolamento/cubo de roda (lado).	Suspensão e direção	90	140.00	t
46	Alinhamento de direção	Alinhamento computadorizado do eixo dianteiro.	Pneus e rodas	40	80.00	t
47	Balanceamento (4 rodas)	Balanceamento eletrônico das quatro rodas.	Pneus e rodas	40	80.00	t
48	Geometria completa	Alinhamento 3D dos dois eixos com ajuste de cambagem/cáster quando possível.	Pneus e rodas	60	150.00	t
49	Rodízio de pneus	Rodízio dos pneus conforme manual e calibragem.	Pneus e rodas	30	50.00	t
50	Troca de embreagem	Remoção do câmbio e substituição do kit de embreagem (platô, disco e rolamento).	Transmissão	300	550.00	t
51	Troca de óleo do câmbio manual	Drenagem e reabastecimento do óleo da caixa de câmbio.	Transmissão	40	90.00	t
52	Troca de fluido do câmbio automático	Troca parcial do ATF com verificação de nível a quente.	Transmissão	90	220.00	t
53	Troca de junta homocinética	Substituição da homocinética (lado) e coifa.	Transmissão	90	150.00	t
54	Troca de bateria	Substituição da bateria, teste do sistema de carga e registro na central (quando aplicável).	Elétrica	20	40.00	t
55	Teste de bateria e sistema de carga	Teste de bateria, alternador e motor de partida.	Elétrica	20	50.00	t
56	Troca de alternador	Substituição do alternador e teste de carga.	Elétrica	90	160.00	t
57	Troca de motor de partida	Substituição do motor de partida.	Elétrica	90	160.00	t
58	Troca de lâmpadas (por lâmpada)	Substituição de lâmpada de farol/lanterna.	Elétrica	15	25.00	t
59	Regulagem de faróis	Ajuste da altura do facho dos faróis com regloscópio.	Elétrica	20	40.00	t
60	Troca de platinado e condensador	Ignição convencional (veículos antigos).	Elétrica	40	70.00	f
\.


--
-- Name: servicos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.servicos_id_seq', 60, true);


--
-- Name: servicos servicos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicos
    ADD CONSTRAINT servicos_pkey PRIMARY KEY (id);


--
-- Name: ix_servicos_ativo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_servicos_ativo ON public.servicos USING btree (ativo);


--
-- Name: ix_servicos_categoria; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_servicos_categoria ON public.servicos USING btree (categoria);


--
-- PostgreSQL database dump complete
--

\unrestrict gowgarage

