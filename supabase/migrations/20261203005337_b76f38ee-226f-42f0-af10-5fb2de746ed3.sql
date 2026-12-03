ALTER TABLE public.colaboradores ADD COLUMN tipo_recebimento text NOT NULL DEFAULT 'quinzena' CHECK (tipo_recebimento IN ('quinzena','diaria')), ADD COLUMN valor_diaria numeric NULL CHECK (valor_diaria >= 0 AND valor_diaria <> 'NaN'::numeric);
ALTER TABLE public.fechamentos_folha ADD COLUMN tipo_folha text NOT NULL DEFAULT 'quinzenal' CHECK (tipo_folha IN ('quinzenal','diaria'));
ALTER TABLE public.fechamentos_folha DROP CONSTRAINT fechamentos_folha_data_pagamento_key;
ALTER TABLE public.fechamentos_folha ADD CONSTRAINT fechamentos_folha_data_tipo_key UNIQUE (data_pagamento,tipo_folha);
CREATE OR REPLACE FUNCTION public.restaurar_backup_rjr(backup jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $function$
BEGIN
 IF jsonb_typeof(backup->'colaboradores') IS DISTINCT FROM 'array' OR jsonb_typeof(backup->'registros') IS DISTINCT FROM 'array' OR jsonb_typeof(backup->'feriados') IS DISTINCT FROM 'array' OR jsonb_typeof(backup->'salarios') IS DISTINCT FROM 'array' OR jsonb_typeof(backup->'configuracoes') IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Backup inválido';
 END IF;
 DELETE FROM public.registros_dia WHERE id IS NOT NULL;
 DELETE FROM public.colaboradores WHERE id IS NOT NULL;
 DELETE FROM public.feriados WHERE data IS NOT NULL;
 DELETE FROM public.salarios_funcao WHERE funcao IS NOT NULL;
 INSERT INTO public.colaboradores(id,nome,cpf,funcao,ativo,salario,chave_pix,recebe_extra,tipo_recebimento,valor_diaria)
 SELECT id,nome,cpf,funcao,ativo,salario,chave_pix,COALESCE("recebeExtra",true),COALESCE("tipoRecebimento",'quinzena'),"valorDiaria"
 FROM jsonb_to_recordset(backup->'colaboradores') AS x(id uuid,nome text,cpf text,funcao text,ativo boolean,salario numeric,chave_pix text,"recebeExtra" boolean,"tipoRecebimento" text,"valorDiaria" numeric);
 INSERT INTO public.registros_dia(colaborador_id,data,status,horas_manuais,entrada_min,saida_min) SELECT colaborador_id,data,status,horas_manuais,entrada_min,saida_min FROM jsonb_to_recordset(backup->'registros') AS x(colaborador_id uuid,data date,status text,horas_manuais numeric,entrada_min integer,saida_min integer);
 INSERT INTO public.feriados(data) SELECT value::date FROM jsonb_array_elements_text(backup->'feriados');
 INSERT INTO public.salarios_funcao(funcao,salario) SELECT funcao,salario FROM jsonb_to_recordset(backup->'salarios') AS x(funcao text,salario numeric);
 INSERT INTO public.configuracoes(id,divisor,pct50,pct100) VALUES(1,(backup->'configuracoes'->>'divisor')::numeric,(backup->'configuracoes'->>'pct50')::numeric,(backup->'configuracoes'->>'pct100')::numeric) ON CONFLICT(id) DO UPDATE SET divisor=excluded.divisor,pct50=excluded.pct50,pct100=excluded.pct100;
END $function$;