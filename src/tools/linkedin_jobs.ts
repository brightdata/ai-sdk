import {tool} from 'ai';
import {z} from 'zod';
import {bdclient} from '@brightdata/sdk';
import {get_brightdata_api_key} from './env';
import {format_tool_result, resolve_snapshot_result}
    from './snapshot_resolver';

const DEFAULT_LIMIT = 10;

interface LinkedinJobsOptions {
    api_key?: string;
    limit?: number;
}

export const linkedin_jobs = (opt: LinkedinJobsOptions = {})=>{
    const api_key = get_brightdata_api_key(opt.api_key);
    const client = new bdclient({
        apiKey: api_key,
        autoCreateZones: true,
    });
    const input_schema = z.object({
        location: z.string()
            .describe('Job location (e.g., "New York, NY")'),
        keyword: z.string().optional()
            .describe('Job title or keyword'),
        country: z.string().length(2).optional()
            .describe('Country code'),
        limit: z.number().int().positive().optional()
            .describe('Maximum number of jobs to return'),
    });
    return tool({
        description: 'Search for LinkedIn job postings by location and'
            +' keyword.',
        inputSchema: input_schema,
        execute: async ({
            location,
            keyword,
            country,
            limit,
        }: z.infer<typeof input_schema>)=>{
            // the sdk drops limitPerInput unless async is set
            const dataset_opt = {
                format: 'json' as const,
                async: true,
                limitPerInput: limit || opt.limit || DEFAULT_LIMIT,
            };
            try {
                const result = await client.datasets.linkedin.discoverJobs(
                    [{
                        location,
                        keyword,
                        country: country?.toLowerCase(),
                    }],
                    dataset_opt,
                );
                const resolved_result = await resolve_snapshot_result(
                    client,
                    api_key || '',
                    result,
                    {
                        format: 'json',
                    },
                );
                return format_tool_result(resolved_result);
            } catch(e){
                return 'Error fetching LinkedIn jobs: '+String(e);
            }
        },
    });
};
