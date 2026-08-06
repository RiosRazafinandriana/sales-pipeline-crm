import {
  extractMailTemplateVariableKeys,
  mergeMailTemplateVariables,
} from './mail-template-variable.types';

describe('mail template variables', () => {
  it('extracts unique supported tokens from the subject and HTML', () => {
    expect(
      extractMailTemplateVariableKeys(
        'Bonjour {{client_name}}',
        '<a href="{{quote_url}}">{{client_name}}</a>',
      ),
    ).toEqual(['client_name', 'quote_url']);
  });

  it('keeps declared settings and creates missing definitions', () => {
    expect(
      mergeMailTemplateVariables(
        [
          {
            key: 'client_name',
            label: 'Nom du client',
            type: 'text',
            required: false,
            defaultValue: 'Client',
          },
        ],
        '{{client_name}} {{quote_url}}',
      ),
    ).toEqual([
      {
        key: 'client_name',
        label: 'Nom du client',
        type: 'text',
        required: false,
        defaultValue: 'Client',
      },
      {
        key: 'quote_url',
        label: 'Quote url',
        type: 'text',
        required: true,
        defaultValue: '',
      },
    ]);
  });
});
